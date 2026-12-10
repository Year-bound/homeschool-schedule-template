import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ScheduleMaker } from "./components/ScheduleMaker";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ScheduleMaker />
  </StrictMode>,
);
