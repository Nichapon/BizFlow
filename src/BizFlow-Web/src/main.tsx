import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "toastr/build/toastr.min.css";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
