// When to try again after a refused upload (NFR-SEC-03#4): the server's Retry-After, as the texts show it.

/** The values of a "try again" text. A type and not an interface, so that it fits the options of `t`. */
export type Retry = {
  /** The clock time, rounded up to a whole minute so that it is never too early. */
  time: string;
  /** For a short wait. */
  seconds: number;
};

/** Worked out once, when the answer arrives: a later drawing of the text must not move the time. */
export function retryOf(response: Response, now = Date.now()): Retry {
  const seconds = Number(response.headers.get("retry-after") ?? "0");
  const minute = 60_000;
  const at = now + seconds * 1000;
  const rounded = at % minute === 0 ? at : at - (at % minute) + minute;
  const format = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });
  return { time: format.format(rounded), seconds };
}
