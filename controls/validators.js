

export class Validator {

    static email(email) {
        if (typeof email !== "string") return false;
        return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
    }

    static tel(tel) {
        const clean = String(tel).replace(/[\s.-]/g, "");

        if (/^(?:\+229|00229)?01\d{8}$/.test(clean)) return true;

        return /^\+[1-9]\d{7,14}$/.test(clean);
    }

    static file(file, { types = ["image/png", "image/jpeg", "image/webp", "image/jpg",], maxSizeMo = 2 } = {}) {
        if (!(file instanceof File)) return false;
        if (!types.includes(file.type)) return false;
        return file.size <= maxSizeMo * 1024 * 1024;
    }

    static ifu(ifu) {
        return /^\d{13}$/.test(String(ifu).replace(/\s/g, ""));
    }


    static async compressImage(file, { maxWidth = 1280, quality = 0.8 } = {}) {
        if (!(file instanceof File) || !file.type.startsWith("image/")) return file;

        const bitmap = await createImageBitmap(file);
        const scale = Math.min(1, maxWidth / bitmap.width);
        const canvas = document.createElement("canvas");
        canvas.width  = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);

        const blob = await new Promise(res => canvas.toBlob(res, "image/jpeg", quality));
        return new File([blob], file.name.replace(/\.\w+$/, ".jpg"), { type: "image/jpeg" });
    }
}