import type { NavigationData } from "../catalog.server";
import HeaderClient from "./HeaderClient";

export default function SiteHeader({ data }: { data: NavigationData }) {
  return <HeaderClient data={data} />;
}
