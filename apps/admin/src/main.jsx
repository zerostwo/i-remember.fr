import React from "react";
import { createRoot } from "react-dom/client";
import "../../../src/index.css";
import "./admin.css";
import "./editorial.css";
import "./library.css";
import { AdminApp } from "./AdminApp.jsx";
import "./shell.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AdminApp />
  </React.StrictMode>,
);
