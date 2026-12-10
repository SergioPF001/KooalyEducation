export class SharedRef {}
export class SharedObject {}
export class EventEmitter { addListener() { return { remove() {} }; } }
export class NativeModule {}
export class UnavailabilityError extends Error {}
export class CodedError extends Error {}
export const requireNativeViewManager = () => () => null;
export const requireNativeView = requireNativeViewManager;
export const registerWebModule = () => {};
export const useEvent = () => null;
export const useEventListener = () => {};
export const requireNativeModule = () => ({});
export const requireOptionalNativeModule = () => null;
export const NativeModulesProxy = {};
export const Platform = { OS: 'web' };
