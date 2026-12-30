import { Terminal } from "@/components/terminal/Terminal";
import { I18nProvider } from "@/i18n";

export default function Page() {
  return (
    <I18nProvider>
      <Terminal />
    </I18nProvider>
  );
}
