import { Router } from 'express';
import type { Request, Response } from 'express';
import prisma from '../services/database.js';
import { authenticateJwt, requireRole } from '../middleware/auth.js';
import logger from '../utils/logger.js';
import { USER_ROLES } from '../constants/index.js';

const router = Router();

// All routes require authentication
router.use(authenticateJwt);

// GET /api/departments - Get all departments
router.get('/', async (req: Request, res: Response) => {
  try {
    const { search, isActive = 'true' } = req.query;

    const where: any = {};

    if (search) {
      where.OR = [
        { name: { contains: search as string } },
        { description: { contains: search as string } },
      ];
    }

    if (isActive === 'true') {
      where.isActive = true;
    } else if (isActive === 'false') {
      where.isActive = false;
    }

    const departments = await prisma.department.findMany({
      where,
      include: {
        _count: {
          select: {
            assets: true,
          },
        },
      },
      orderBy: { name: 'asc' },
    });

    res.json(departments);
  } catch (error) {
    logger.error('Error fetching departments:', error);
    res.status(500).json({ error: 'Failed to fetch departments' });
  }
});

// POST /api/departments - Create new department (requires ADMIN)
router.post('/', requireRole([USER_ROLES.ADMIN]), async (req: Request, res: Response) => {
  try {
    const { name, description } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Department name is required' });
    }

    // Check if department already exists
    const existing = await prisma.department.findUnique({
      where: { name },
    });

    if (existing) {
      return res.status(400).json({ error: 'Department already exists' });
    }

    const department = await prisma.department.create({
      data: {
        name,
        description,
      },
    });

    res.status(201).json(department);
  } catch (error) {
    logger.error('Error creating department:', error);
    res.status(500).json({ error: 'Failed to create department' });
  }
});

// PUT /api/departments/:id - Update department (requires ADMIN)
router.put('/:id', requireRole([USER_ROLES.ADMIN]), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, description, isActive } = req.body;

    const updates: any = {};
    if (name !== undefined) updates.name = name;
    if (description !== undefined) updates.description = description;
    if (isActive !== undefined) updates.isActive = isActive;

    const department = await prisma.department.update({
      where: { id },
      data: updates,
    });

    res.json(department);
  } catch (error) {
    logger.error('Error updating department:', error);
    res.status(500).json({ error: 'Failed to update department' });
  }
});

// GET /api/departments/export - Export departments to CSV or Excel
router.get('/export', async (req: Request, res: Response) => {
  try {
    const { format = 'csv' } = req.query;

    const departments = await prisma.department.findMany({
      where: { isActive: true },
      include: {
        _count: {
          select: {
            assets: true,
          },
        },
      },
      orderBy: { name: 'asc' },
    });

    if (format === 'excel') {
      const ExcelJS = await import('exceljs');
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Departments');

      worksheet.columns = [
        { header: 'Name', key: 'name', width: 30 },
        { header: 'Description', key: 'description', width: 50 },
        { header: 'Asset Count', key: 'assetCount', width: 15 },
        { header: 'Active', key: 'isActive', width: 10 },
      ];

      departments.forEach((dept) => {
        worksheet.addRow({
          name: dept.name,
          description: dept.description || '',
          assetCount: dept._count.assets,
          isActive: dept.isActive ? 'Yes' : 'No',
        });
      });

      worksheet.getRow(1).font = { bold: true };
      worksheet.getRow(1).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFE0E0E0' },
      };

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename=departments_export_${new Date().toISOString().split('T')[0]}.xlsx`);

      await workbook.xlsx.write(res);
      res.end();
    } else {
      const csvWriter = await import('csv-writer');
      const createCsvStringifier = csvWriter.createObjectCsvStringifier;

      const csvStringifier = createCsvStringifier({
        header: [
          { id: 'name', title: 'Name' },
          { id: 'description', title: 'Description' },
          { id: 'assetCount', title: 'Asset Count' },
          { id: 'isActive', title: 'Active' },
        ],
      });

      const records = departments.map((dept) => ({
        name: dept.name,
        description: dept.description || '',
        assetCount: dept._count.assets,
        isActive: dept.isActive ? 'Yes' : 'No',
      }));

      const csvOutput = csvStringifier.getHeaderString() + csvStringifier.stringifyRecords(records);

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename=departments_export_${new Date().toISOString().split('T')[0]}.csv`);

      res.send(csvOutput);
    }
  } catch (error) {
    logger.error('Error exporting departments:', error);
    res.status(500).json({ error: 'Failed to export departments' });
  }
});

export default router; 