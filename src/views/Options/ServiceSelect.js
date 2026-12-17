import { useI18n } from "../../hooks/I18n";
import { ServiceSelectControl } from "./ServiceTranslateControls";

export default function ServiceSelect(props) {
  const i18n = useI18n();
  return <ServiceSelectControl {...props} i18n={i18n} />;
}
