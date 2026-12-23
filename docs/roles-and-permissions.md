# Roles and permissions

| Capability | Reception | Doctor | Lab | Pharmacy | Management/Admin |
|---|---:|---:|---:|---:|---:|
| Register/search patients | Yes | Search | No | Search by visit | Yes |
| Create OP visit | Yes | No | No | No | Yes |
| View doctor queue | No | Own queue | No | No | Yes |
| Consultation/diagnosis | No | Yes | No | No | View reports |
| Order lab tests | No | Yes | No | No | No |
| Enter lab results | No | No | Yes | No | No |
| Review lab results | No | Yes | Own results | No | Reports |
| Create prescription | No | Yes | No | No | No |
| View prescription | No | Yes | No | Yes | Reports |
| Dispense medicines | No | No | No | Yes | No |
| Manage users/master data | No | No | No | No | Yes |
| Reports and exports | No | Limited own summary | No | No | Yes |

The backend is the authority. Hiding a button in the frontend is never treated
as security.
