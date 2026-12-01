# Putting WasteSmart online

You need a Node.js host that can run a Dockerfile, and a MySQL database.
Hosting prices and free tiers change, so check them before choosing.

## Steps
1. Create a MySQL database at your provider.
2. New, empty database only: run `database/schema.sql` on it.
3. Connect the host to your GitHub repository and choose the Dockerfile.
4. Add the settings from `server/env.example` as environment variables on the host.
   - `JWT_SECRET`: a new, long random value.
   - `CLIENT_ORIGIN`: your website address, such as `https://your-app.example`.
   - `TRUST_PROXY=1`
   - `DB_SSL=true` if your database provider requires it.
5. In the host's console run `node migrate.js`, then `node create-admin.js`.
6. Open `https://your-app.example/api/health` to confirm the server runs.

HTTPS is required for GPS on phones and for the M-Pesa callback.

Run one copy of the server. Login limits are kept in memory, and the
background tasks are designed for a single copy.

## Turning on outside services
Fill in the settings, then restart. Test with sandbox keys first.
- SMS: Africa's Talking account.
- Email: Brevo account with a verified sender.
- M-Pesa: Daraja app. Going live needs your own Paybill or Till and Safaricom approval.

## Before real users
- Back up the database regularly.
- The public OpenStreetMap tile and OSRM routing servers have usage limits. Choose a hosted map service.
- Write a privacy notice. The app stores names, phone numbers, locations and photos.
  Check your duties under Kenya's Data Protection Act.
