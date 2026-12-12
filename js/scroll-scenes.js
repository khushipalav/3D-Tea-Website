import gsapModule from "https://cdn.jsdelivr.net/npm/gsap@3.15.1/index.js";
import ScrollTriggerModule from "https://cdn.jsdelivr.net/npm/gsap@3.15.1/ScrollTrigger.js";

const gsap = gsapModule.gsap || gsapModule.default?.gsap || gsapModule.default || gsapModule;
const ScrollTrigger = ScrollTriggerModule.ScrollTrigger || ScrollTriggerModule.default || ScrollTriggerModule;
gsap.registerPlugin(ScrollTrigger);

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const video = document.querySelector("#pour-video");

if (video && !reduceMotion) {
  video.pause();

  const setup = () => {
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: "#experience",
        start: "top top",
        end: "+=2500",   // how long the scene stays pinned
        scrub: 1,
        pin: true
      }
    });

    tl.to(video, { currentTime: video.duration, ease: "none", duration: 1 }, 0);
    tl.fromTo(".scene-text", { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.2 }, 0);
    tl.to(".scene-text", { opacity: 0, duration: 0.2 }, 0.8);
  };

  if (video.readyState >= 1) setup();
  else video.addEventListener("loadedmetadata", setup, { once: true });
}