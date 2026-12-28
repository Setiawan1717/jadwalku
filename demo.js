// Mode demo (/demo). Hanya boleh mengimpor lapisan data memori.
import { $ } from "./ui/common.js";
import { createOrbit } from "./ui/orbit.js";
import { createMemoryData } from "./lib/data/memory.js";
import { WA_NUMBER } from "./contact.js";

const NAMES = ["Rani", "Dimas"];
const showLocked = () => $("#locked").showModal();

let profile = NAMES[0]; // hanya di memori, kembali ke awal saat halaman dimuat ulang
const profileStore = { load: () => profile, save: (p) => { profile = p; } };

const data = createMemoryData({ names: NAMES, onLocked: showLocked });
const orbit = createOrbit({ data, names: NAMES, profileStore, onLogout: showLocked });

if (/^\d{8,15}$/.test(WA_NUMBER)) {
  $("#wa").href = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent("Halo, saya tertarik dengan Orbit.")}`;
  $("#wa").hidden = false;
} else {
  $("#wa-empty").hidden = false;
}
$("#locked-close").addEventListener("click", () => $("#locked").close());

orbit.setSignedIn(true);
