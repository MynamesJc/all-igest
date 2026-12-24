const api = (file) => new URL(`../../models/php-model/${file}`, import.meta.url).href;

export const COMPANY_API = api("company.php");
export const ACTIVITIES_API = api("activities.php");
export const SESSIONS_API = api("sessions.php");
export const SITES_API = api("sites.php");
export const RECEIPTS_CATEGORIES_API = api("receipts-categories.php");
export const PAYMENTS_API = api("payments.php");
export const ORDERS_API = api("orders.php");
export const PRODUCTS_API = api("products.php");
export const MAIL_API = api("email.php");
export const ENTRIES_API = api("entries.php");
export const EVENTS_API = api("events.php");
export const HISTORIQUE_API = api("historiques.php");
export const INVENTORIES_API = api("inventories.php");
export const USERS_API = api("user.php");