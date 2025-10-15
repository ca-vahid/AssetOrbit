import { Router } from 'express';
import type { Request, Response } from 'express';
import prisma from '../services/database.js';
import { authenticateJwt } from '../middleware/auth.js';
import logger from '../utils/logger.js';

const router = Router();

// All routes require authentication
router.use(authenticateJwt);

// GET /api/activities - Get all activities with optional filters
router.get('/', async (req: Request, res: Response) => {
  try {
    const { action, entityType, limit = '100' } = req.query;

    const where: any = {};
    if (action) where.action = action as string;
    if (entityType) where.entityType = entityType as string;

    const activities = await prisma.activityLog.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            displayName: true,
            email: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: parseInt(limit as string),
    });

    res.json(activities);
  } catch (error) {
    logger.error('Error fetching activities:', error);
    res.status(500).json({ error: 'Failed to fetch activities' });
  }
});

// GET /api/activities/:entityType/:entityId - Get activities for a specific entity
router.get('/:entityType/:entityId', async (req: Request, res: Response) => {
  try {
    const { entityType, entityId } = req.params;
    const { limit = '50' } = req.query;

    const activities = await prisma.activityLog.findMany({
      where: {
        entityType,
        entityId,
      },
      include: {
        user: {
          select: {
            id: true,
            displayName: true,
            email: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: parseInt(limit as string),
    });

    // Parse changes JSON and create meaningful details
    const activitiesWithParsedChanges = activities.map((activity) => ({
      ...activity,
      details: activity.changes ? (() => {
        try {
          const parsed = JSON.parse(activity.changes);
          
          // If there's a description, use it
          if (parsed.description) return parsed.description;
          
          // If there's an action, use it
          if (parsed.action) return parsed.action;
          
          // If there's an operation, use it
          if (parsed.operation) return `${parsed.operation} operation`;
          
          // Try to build a description from changes
          const changeKeys = Object.keys(parsed).filter(key => 
            key !== 'description' && key !== 'action' && key !== 'operation' && 
            typeof parsed[key] === 'object' && parsed[key].from !== undefined
          );
          
          if (changeKeys.length > 0) {
            const descriptions = changeKeys.map(key => {
              const change = parsed[key];
              switch (key) {
                case 'assignedToId':
                  if (change.to && !change.from) return 'Asset assigned';
                  if (!change.to && change.from) return 'Asset unassigned';
                  if (change.to !== change.from) return 'Asset reassigned';
                  break;
                case 'status':
                  return `Status: ${change.from} → ${change.to}`;
                case 'condition':
                  return `Condition: ${change.from} → ${change.to}`;
                default:
                  return `${key} updated`;
              }
              return null;
            }).filter(Boolean);
            
            if (descriptions.length > 0) {
              return descriptions.join(', ');
            }
          }
          
          // Fallback to the raw changes
          return activity.changes;
        } catch {
          return activity.changes;
        }
      })() : null,
    }));

    res.json(activitiesWithParsedChanges);
  } catch (error) {
    logger.error('Error fetching activities:', error);
    res.status(500).json({ error: 'Failed to fetch activities' });
  }
});

// GET /api/activities/export - Export activity log to CSV or Excel (requires ADMIN)
router.get('/export', async (req: Request, res: Response) => {
  try {
    const { format = 'csv', limit = '1000' } = req.query;

    const activities = await prisma.activityLog.findMany({
      include: {
        user: {
          select: {
            displayName: true,
            email: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: parseInt(limit as string),
    });

    if (format === 'excel') {
      const ExcelJS = await import('exceljs');
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Activity Log');

      worksheet.columns = [
        { header: 'Date', key: 'date', width: 20 },
        { header: 'User', key: 'user', width: 25 },
        { header: 'Action', key: 'action', width: 15 },
        { header: 'Entity Type', key: 'entityType', width: 15 },
        { header: 'Entity ID', key: 'entityId', width: 35 },
        { header: 'Changes', key: 'changes', width: 50 },
      ];

      activities.forEach((activity) => {
        worksheet.addRow({
          date: activity.createdAt.toISOString(),
          user: activity.user ? `${activity.user.displayName} (${activity.user.email})` : 'System',
          action: activity.action,
          entityType: activity.entityType,
          entityId: activity.entityId || '',
          changes: activity.changes || '',
        });
      });

      worksheet.getRow(1).font = { bold: true };
      worksheet.getRow(1).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFE0E0E0' },
      };

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename=activities_export_${new Date().toISOString().split('T')[0]}.xlsx`);

      await workbook.xlsx.write(res);
      res.end();
    } else {
      const csvWriter = await import('csv-writer');
      const createCsvStringifier = csvWriter.createObjectCsvStringifier;

      const csvStringifier = createCsvStringifier({
        header: [
          { id: 'date', title: 'Date' },
          { id: 'user', title: 'User' },
          { id: 'action', title: 'Action' },
          { id: 'entityType', title: 'Entity Type' },
          { id: 'entityId', title: 'Entity ID' },
          { id: 'changes', title: 'Changes' },
        ],
      });

      const records = activities.map((activity) => ({
        date: activity.createdAt.toISOString(),
        user: activity.user ? `${activity.user.displayName} (${activity.user.email})` : 'System',
        action: activity.action,
        entityType: activity.entityType,
        entityId: activity.entityId || '',
        changes: activity.changes || '',
      }));

      const csvOutput = csvStringifier.getHeaderString() + csvStringifier.stringifyRecords(records);

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename=activities_export_${new Date().toISOString().split('T')[0]}.csv`);

      res.send(csvOutput);
    }
  } catch (error) {
    logger.error('Error exporting activities:', error);
    res.status(500).json({ error: 'Failed to export activities' });
  }
});

export default router; 