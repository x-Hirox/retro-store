import LegalPage from "./LegalPage";
import { DEFAULT_RETURNS_POLICY } from "../utils/returnsPolicy";

export default function Returns() {
  return (
    <LegalPage
      slug="returns"
      path="/returns"
      fallbackTitle="დაბრუნება და გაცვლა"
      fallbackDescription="RetroBit-ის დისტანციური ყიდვის დაბრუნებისა და გაცვლის წესები."
      fallbackContent={DEFAULT_RETURNS_POLICY}
    />
  );
}
