import BibleAppWithTabs from "@/components/BibleAppWithTabs";
import { getAllDatabaseNames } from "@/db";

export default async function Page() {
  const databases = await getAllDatabaseNames();
  return (
    <BibleAppWithTabs
      databases={databases.sort((a, b) => a.localeCompare(b))}
    />
  );
}
