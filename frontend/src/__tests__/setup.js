import "@testing-library/jest-dom/vitest";
class RO { observe() {} disconnect() {} unobserve() {} }
globalThis.ResizeObserver = RO;
Element.prototype.scrollIntoView = () => {};
