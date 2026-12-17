import { useI18n } from "../../hooks/I18n";
import { useState } from "react";
import { Menu, MenuItem, Box } from "@mui/material";
import ApiProviderIcon from "../../components/ApiProviderIcon";
import { ChevronRightIcon } from "../../components/icons";
import { scriptFocus } from "../../hooks/focusModality";
import {
  OPT_ALL_TRANS_TYPES,
  OPT_TRANS_BUILTINAI,
  OPT_TRANS_SYSTEM_TTS,
} from "../../config/api";

// 外部插件目录/实例创建（useProviderPackages/createServiceInstance/
// plugin_service_interface 分类）已随插件体系删除。
export default function AddServiceMenu({ anchorEl, onClose, onSelect }) {
  const i18n = useI18n();
  const systemServices = [
    { type: OPT_TRANS_BUILTINAI, label: i18n("plugin_built_in_ai") },
    { type: OPT_TRANS_SYSTEM_TTS, label: i18n("plugin_system_tts") },
  ];
  const [submenu, setSubmenu] = useState(null);
  const categories = [
    {
      label: i18n("plugin_system_services"),
      entries: systemServices.filter((entry) =>
        OPT_ALL_TRANS_TYPES.includes(entry.type)
      ),
    },
    {
      label: i18n("plugin_network_apis"),
      entries: OPT_ALL_TRANS_TYPES.filter(
        (type) => !systemServices.some((entry) => entry.type === type)
      ).map((type) => ({ type, label: type })),
    },
  ];
  const close = () => {
    setSubmenu(null);
    onClose();
  };
  const back = () => {
    const parent = submenu?.anchor;
    setSubmenu(null);
    requestAnimationFrame(() => scriptFocus(parent ?? null));
  };
  const select = async (entry) => {
    // The same parent callback handles unsaved edits and selects the added card.
    await onSelect(entry.type);
    close();
  };
  if (!anchorEl) return null;
  return (
    <>
      <Menu
        id="add-api-menu"
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={close}
        container={() => anchorEl?.closest(".kt-m3-root")}
        disableScrollLock
        MenuListProps={{ "aria-labelledby": "add-api-button" }}
      >
        {categories.map((category) => (
          <MenuItem
            key={category.label}
            aria-haspopup="menu"
            aria-expanded={submenu?.label === category.label}
            onClick={(event) =>
              setSubmenu({ ...category, anchor: event.currentTarget })
            }
            onKeyDown={(event) => {
              if (event.key === "ArrowRight") {
                event.preventDefault();
                setSubmenu({ ...category, anchor: event.currentTarget });
              }
            }}
          >
            <Box sx={{ flex: 1 }}>{category.label}</Box>
            <ChevronRightIcon />
          </MenuItem>
        ))}
      </Menu>
      <Menu
        anchorEl={submenu?.anchor}
        open={Boolean(anchorEl && submenu)}
        onClose={(_, reason) => (reason === "escapeKeyDown" ? back() : close())}
        container={() => anchorEl?.closest(".kt-m3-root")}
        anchorOrigin={{ vertical: "top", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        disableScrollLock
        sx={{
          pointerEvents: "none",
          "& .MuiPaper-root": {
            pointerEvents: "auto",
          },
        }}
        MenuListProps={{
          "aria-label": submenu?.label,
          onKeyDown: (event) => {
            if (["ArrowLeft", "Escape"].includes(event.key)) {
              event.preventDefault();
              event.stopPropagation();
              back();
            }
          },
        }}
      >
        {submenu?.entries.map((entry) => (
          <MenuItem
            key={entry.type}
            onClick={() => select(entry)}
            sx={{ gap: 1 }}
          >
            <ApiProviderIcon apiType={entry.type} />
            {entry.label}
          </MenuItem>
        ))}
        {!submenu?.entries.length && (
          <MenuItem disabled>{i18n("plugin_no_services_available")}</MenuItem>
        )}
      </Menu>
    </>
  );
}
