# Export Feature Guide

## Overview

The Export feature allows users to export various types of data from AssetOrbit in CSV or Excel formats. This comprehensive guide covers all aspects of the export functionality.

## Supported Export Types

### 1. Assets Export
- **Endpoint**: `GET /api/assets/export`
- **Filters**: Status, Asset Type, Condition, Department, Location, Assigned To
- **Includes**: All asset details, assignment information, purchase info, warranty data
- **Fields Exported**:
  - Asset Tag
  - Type
  - Status
  - Condition
  - Make
  - Model
  - Serial Number
  - Assigned To (Name and Email)
  - Department
  - Location
  - Vendor
  - Purchase Date
  - Purchase Price
  - Warranty End Date
  - Notes

### 2. Staff Export
- **Endpoint**: `GET /api/staff/export`
- **Description**: Exports staff members with their assigned assets
- **Fields Exported**:
  - Display Name
  - Email
  - Asset Count
  - Asset Tags (comma-separated)
  - Asset Types (comma-separated)

### 3. Locations Export
- **Endpoint**: `GET /api/locations/export`
- **Description**: Exports all active locations
- **Fields Exported**:
  - City
  - Province
  - Country
  - Source (AZURE_AD or MANUAL)
  - Asset Count
  - Active Status

### 4. Departments Export
- **Endpoint**: `GET /api/departments/export`
- **Description**: Exports all active departments
- **Fields Exported**:
  - Name
  - Description
  - Asset Count
  - Active Status

### 5. Vendors Export
- **Endpoint**: `GET /api/vendors/export`
- **Description**: Exports all active vendors
- **Fields Exported**:
  - Name
  - Contact Name
  - Email
  - Phone
  - Website
  - Address
  - Asset Count
  - Notes

### 6. Activity Log Export
- **Endpoint**: `GET /api/activities/export`
- **Description**: Exports system activity history (Admin only)
- **Query Parameters**: 
  - `limit`: Number of records to export (default: 1000)
- **Fields Exported**:
  - Date
  - User
  - Action
  - Entity Type
  - Entity ID
  - Changes

## Export Formats

### CSV Format
- Universal format compatible with all spreadsheet applications
- Plain text format, easy to parse programmatically
- Smaller file size
- No formatting or styling
- File extension: `.csv`

### Excel Format
- Formatted spreadsheet with professional styling
- Bold headers with grey background
- Auto-sized columns for better readability
- Better for presentation and reporting
- File extension: `.xlsx`

## Using the Export Feature

### From the Dashboard
1. Click the "Export Report" button in the top right
2. You'll be redirected to `/assets/export`

### From the Export Page
1. Navigate to the Export page
2. **Select Data Type**: Choose what you want to export (Assets, Staff, Locations, etc.)
3. **Apply Filters** (Optional - for Assets only):
   - Status
   - Asset Type
   - Condition
   - Department
   - Location
4. **Select Format**: Choose between CSV or Excel
5. **Click Export**: The file will be downloaded automatically

## API Usage

### Basic Export Request
```javascript
// Export assets as CSV
const response = await api.get('/api/assets/export?format=csv', {
  responseType: 'blob',
});

// Export as Excel
const response = await api.get('/api/assets/export?format=excel', {
  responseType: 'blob',
});
```

### With Filters
```javascript
// Export only laptops in maintenance status
const response = await api.get('/api/assets/export', {
  params: {
    format: 'excel',
    assetType: 'LAPTOP',
    status: 'MAINTENANCE',
  },
  responseType: 'blob',
});
```

### Frontend API Helper
```javascript
import { api } from './services/api';

// Using the API helper
const blob = await api.get('/api/assets/export', {
  params: { format: 'csv', status: 'ASSIGNED' },
  responseType: 'blob',
});

// Create download
const url = window.URL.createObjectURL(blob);
const link = document.createElement('a');
link.href = url;
link.download = 'assets_export.csv';
link.click();
```

## Export Activity Tracking

All export operations are logged in the activity log with:
- User who performed the export
- Timestamp
- Entity type exported
- Number of records
- Applied filters

View recent exports in the sidebar of the Export page.

## File Naming Convention

Exported files follow this naming pattern:
```
{entity}_export_{YYYY-MM-DD}.{extension}
```

Examples:
- `assets_export_2025-10-15.csv`
- `staff_export_2025-10-15.xlsx`
- `locations_export_2025-10-15.csv`

## Backend Implementation

### Route Structure
Each entity has its own export endpoint in its respective route file:
- `/routes/assets.ts` - Assets export
- `/routes/staff.ts` - Staff export
- `/routes/locations.ts` - Locations export
- `/routes/departments.ts` - Departments export
- `/routes/vendors.ts` - Vendors export
- `/routes/activities.ts` - Activity log export

### Common Pattern
All export endpoints follow this pattern:

```typescript
router.get('/export', async (req: Request, res: Response) => {
  const { format = 'csv' } = req.query;
  
  // Fetch data from database
  const data = await prisma.entity.findMany({ /* ... */ });
  
  if (format === 'excel') {
    // Generate Excel file
    const ExcelJS = await import('exceljs');
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Sheet');
    
    // Define columns and add data
    worksheet.columns = [/* ... */];
    data.forEach(item => worksheet.addRow(/* ... */));
    
    // Style headers
    worksheet.getRow(1).font = { bold: true };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE0E0E0' },
    };
    
    // Send response
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=entity_export_${date}.xlsx`);
    await workbook.xlsx.write(res);
    res.end();
  } else {
    // Generate CSV file
    const csvWriter = await import('csv-writer');
    const csvStringifier = csvWriter.createObjectCsvStringifier({
      header: [/* ... */],
    });
    
    const records = data.map(/* ... */);
    const csvOutput = csvStringifier.getHeaderString() + csvStringifier.stringifyRecords(records);
    
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=entity_export_${date}.csv`);
    res.send(csvOutput);
  }
});
```

## Frontend Implementation

### Export Page Component
Located at: `packages/frontend/src/pages/Export.tsx`

Key features:
- Entity selection with visual cards
- Optional filters for assets
- Format selection (CSV/Excel)
- Recent exports history
- Export tips and guidelines
- Real-time feedback (success/error messages)

### Route Configuration
Added to `App.tsx`:
```typescript
<Route path="assets/export" element={<Export />} />
```

## Tips for Users

### Choosing the Right Format

**Use CSV when:**
- Importing into other systems
- Processing data programmatically
- Need smaller file sizes
- Working with version control systems

**Use Excel when:**
- Creating reports for stakeholders
- Need formatted, readable output
- Performing manual data analysis
- Sharing with non-technical users

### Best Practices

1. **Apply Filters**: Export only what you need to reduce file size
2. **Regular Exports**: Schedule regular exports for backup purposes
3. **Check Recent Exports**: Review export history before creating duplicates
4. **Large Datasets**: For very large exports, consider using filters to break into smaller chunks

## Permissions

- **Assets, Staff, Locations, Departments, Vendors**: All authenticated users
- **Activity Log**: Admin users only

## Error Handling

The export feature includes comprehensive error handling:

- **401 Unauthorized**: User not authenticated
- **403 Forbidden**: Insufficient permissions (e.g., non-admin trying to export activities)
- **500 Server Error**: Database or file generation error

Error messages are displayed in the UI with actionable information.

## Performance Considerations

- Large exports (>10,000 records) may take several seconds
- Excel files are larger than CSV (typically 2-3x)
- The UI shows a loading state during export
- All exports are generated on-demand (not cached)

## Future Enhancements

Potential improvements for future versions:

1. **Scheduled Exports**: Automatic exports on a schedule
2. **Custom Column Selection**: Choose which fields to include
3. **Email Delivery**: Send exports via email
4. **Export Templates**: Save filter configurations
5. **Batch Downloads**: Export multiple entity types at once
6. **Export History**: Detailed log of all past exports
7. **Large Dataset Optimization**: Streaming for very large datasets

## Troubleshooting

### Export Button Not Working
- Check browser console for errors
- Verify authentication status
- Check network tab for failed requests

### File Not Downloading
- Check browser's download settings
- Verify popup blockers aren't interfering
- Check available disk space

### Empty Export
- Verify filters aren't too restrictive
- Check that data exists in the database
- Review query parameters in network tab

### Format Issues in Excel
- Ensure you're using a compatible Excel version (2007+)
- Try opening with Google Sheets or LibreOffice as alternative

## Support

For issues or questions about the export feature:
1. Check this documentation
2. Review the backend logs for errors
3. Contact your system administrator
4. Submit an issue in the project repository

