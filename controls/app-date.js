
export const AppDate = {
    iso: date_iso(new Date()),
    handler: null,

    get from() { return AppDate.iso; },
    get to()   { return AppDate.iso; },

    set(iso) {
        AppDate.iso = iso;
        AppDate.handler?.();
    },

    onChange(fn) { AppDate.handler = fn; }
};