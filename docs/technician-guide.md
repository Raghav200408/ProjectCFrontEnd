# Technician Role

The Technician workspace gives technicians a focused view of their assigned work. It brings together today’s jobs, job details, inspection checklists, and personal job history.

## Dashboard

The dashboard shows the technician’s assignments scheduled for today. Summary cards give a quick count of today’s jobs, jobs in progress, completed jobs, and overdue jobs. The status filter narrows the job list to all jobs, in-progress jobs, pending jobs, or scheduled jobs.

For an assigned or accepted job, **Start** changes its assignment status to **In Progress** and opens the job details. Jobs already in progress or completed can be opened from the same list. Returning to the dashboard refreshes the assignment data and its summary counts.

## Job details

The **Overview** presents the selected job’s vehicle, registration, service, scheduled time, customer information, assignment status, and work progress. A technician can complete a job once it is in progress by selecting **Complete Job**. The assignment status then becomes **Completed**.

**Pause Job** is currently unavailable. The **Repair Tasks**, **Parts**, **Notes**, and **Customer** tabs are visible but are not connected to working views. The implemented detail views are **Overview** and **Inspection Checklist**.

## Inspection checklist

The checklist is shown within the job details page. Its contents are loaded according to whether the booking uses an individual service or a service catalogue. Checklist items are grouped by area. Each item has a status dropdown with **Pass**, **Attention**, and **Fail**, a notes field, and a photo control.

**Save Progress** stores the checklist’s inspection and item results. The camera control offers **Upload image** or **Open camera**. Selected or captured images appear as local previews; photos are not uploaded to the server and do not persist after leaving the page. Checklist statuses and notes do persist after a successful save.

## Job History

Job History displays assignments for the technician profile associated with the signed-in technician. The date range and status filters narrow the list. The displayed job date is the assignment date from `booking_assignments.assigned_at`. **View** opens a summary of the selected job, including its vehicle, service, date, and status.

## Loading and errors

Dashboard and checklist sections show loading states while information is being retrieved. If loading fails, an error and retry action are shown where available. Failed job updates or checklist saves display an error instead of indicating that the change succeeded.
