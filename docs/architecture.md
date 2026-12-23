# Architecture

## Production shape

```text
Reception / Doctor / Lab / Pharmacy / Management browsers
                         |
                    Hospital LAN
                         |
              Central hospital computer
              - Backend/API service
              - Built React frontend
              - PostgreSQL service
              - Scheduled database backups
```

No internet or cloud service is required for daily hospital operation.

## Startup and recovery

- PostgreSQL runs as an automatic operating-system service.
- The backend runs as an automatic service (systemd on Linux; a Windows
  service wrapper such as NSSM on Windows).
- Services start before desktop login, so staff do not need the central
  computer PIN to restart the hospital system.
- Avoid a pre-boot PIN that would block unattended recovery.
- Configure BIOS/UEFI to power on when electricity returns where supported.
- Use a UPS and test shutdown, restart, power-loss, backup, and restore before
  real patient data is entered.

## Security boundaries

- Every staff member has an individual account.
- The API checks the authenticated role on every protected route.
- Changing a browser URL cannot grant another department's access.
- Lab responses exclude prescriptions and unrelated clinical details.
- Pharmacy responses exclude lab reports and unrelated clinical details.
- Management reports and exports are restricted to management/admin roles.
- Important actions are written to the audit log.
