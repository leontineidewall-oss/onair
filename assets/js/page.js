import { $, api, set, fmt, reveal, words, glide, navSolid, clock, term } from "./core.js?v=1";
words(); reveal(); glide(); navSolid(); clock(); term.init();
api("sol").then(s => set("nsol", fmt.usd(s.price))).catch(() => {});
