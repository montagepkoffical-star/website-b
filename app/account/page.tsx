import AccountClient from "./AccountClient";
import { supabasePublicConfig } from "../../lib/supabase/server";
export default function AccountPage() { const config = supabasePublicConfig(); return config ? <AccountClient config={config} /> : <main><h1>Account unavailable</h1></main>; }
