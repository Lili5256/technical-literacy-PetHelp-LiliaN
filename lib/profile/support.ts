// Support address of «Написать в поддержку» and «Удалить аккаунт» (spec 019).
// Placeholder until the real address is chosen (DESIGN.md, «Расхождения»): .example never delivers mail.
export const SUPPORT_EMAIL = "support@pethelp.example";

export const SUPPORT_HREF = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("PetHelp: вопрос")}`;
