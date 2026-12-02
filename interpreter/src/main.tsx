import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import DoctorCard from "./components/DoctorCard";
import "./styles.css";
import "./focus.css";
import "./refresh.css";

// A card's QR opens /card/<patient>: the doctor's page, not the patient's app.
// (On GitHub Pages the site sits under /medical-passport/, and 404.html serves this same page for /card/ links.)
const doctorCard = /^\/card\/([^/]+)\/?$/.exec("/" + location.pathname.slice(import.meta.env.BASE_URL.length))?.[1];

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {doctorCard ? <DoctorCard id={doctorCard} /> : <App />}
  </StrictMode>,
);
