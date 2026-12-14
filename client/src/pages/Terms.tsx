import LegalPage from "./LegalPage";

const FALLBACK = `## წესები და პირობები — RetroBit

ამ საიტით სარგებლობით ეთანხმებით RetroBit-ის წესებს.

დეტალებისთვის დაგვიკავშირდი: retrobit.support@gmail.com`;

export default function Terms() {
  return (
    <LegalPage
      slug="terms"
      path="/terms"
      fallbackTitle="წესები და პირობები"
      fallbackDescription="RetroBit-ის წესები და პირობები."
      fallbackContent={FALLBACK}
    />
  );
}
