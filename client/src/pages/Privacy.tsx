import LegalPage from "./LegalPage";

const FALLBACK = `## კონფიდენციალურობის პოლიტიკა — RetroBit

შეკვეთისა და ანგარიშის მონაცემებს ვიყენებთ მხოლოდ მიწოდებისა და მხარდაჭერისთვის.

კონტაქტი: retrobit.support@gmail.com`;

export default function Privacy() {
  return (
    <LegalPage
      slug="privacy"
      path="/privacy"
      fallbackTitle="კონფიდენციალობა"
      fallbackDescription="RetroBit-ის კონფიდენციალურობის პოლიტიკა."
      fallbackContent={FALLBACK}
    />
  );
}
