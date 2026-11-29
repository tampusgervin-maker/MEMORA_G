# Memora authentication setup (XAMPP)

1. Start Apache and MySQL in the XAMPP Control Panel.
2. In phpMyAdmin, import `database.sql` to create the `memora` database, `users` table, and `notes` table.
3. Place the project in XAMPP's `htdocs` directory and open `http://localhost/G_Memora/`.
4. The default local database connection is `localhost`, database `memora`, user `root`, with an empty password. Set `DB_HOST`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` environment variables to use different credentials.
5. Create an account with **Sign up**, then sign in. Promote an account to administrator only when needed by setting its `role` to `admin` in phpMyAdmin; regular sign-ups always receive the `user` role.

Passwords and normalized security answers are stored as PHP password hashes. Notes are stored in MySQL and belong to the account that created them. On first load after this update, notes saved in that browser's local storage are imported into MySQL. Recovery answers are limited to 72 bytes, and five incorrect attempts lock recovery for that account for 15 minutes.
