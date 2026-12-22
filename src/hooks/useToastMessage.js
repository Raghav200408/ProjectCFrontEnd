import { useState } from "react";
import { notify } from "../components/AppFeedback.jsx";

export function useToastMessage(tone = "error") {
  const [current, setCurrent] = useState("");
  const setMessage = (message, nextTone = tone) => {
    setCurrent(message);
    if (message) notify(message, nextTone);
  };
  return [current, setMessage];
}
