// Súng có thanh charge (giữ chuột tụ lực). Ghi mã gốc => áp dụng cho MỌI skin của súng đó (mã skin bỏ dần đuôi _xxx để so).
// Đã loại SCAR Light-S White Tiger, Balisong Luminous Edge, M4A1-S Dragon Aspect (chỉ hiện ở PVP) và QBZ-03-Knife Enigmatic Beast (dùng ô kỹ năng, không có thanh charge)
window.HUD_CHARGE={
  "ak47_k_ironbeast": 1              // AK47-Knife Transformers (AK47-无影)
};
// Ô kỹ năng ở góc phải HUD (thay cho ô phím). Mã gốc => file trong skin/HUD (áp dụng cho mọi skin của súng đó)
window.HUD_SKILL={
  "qbz03_knife_enigmaticbeast": "skill_qbz03_enigmaticbeast.png",   // WeaponSkill_QBZ03_EnigmaticBeast_ChargingSkill.DTX (ô sáng + chuột phải)
  "m14ebr_s_blacktortoise": "skill_m14ebr_blacktortoise.png",        // Key_R_Grenade.DTX (ô sáng), nằm cạnh ô phím 1
  "uspmatch_bornbeast": "skill_uspmatch_bornbeast.png",              // R_PistolChange.DTX (ô sáng)
  "uspmatch_s_bornbeast": "skill_uspmatch_bornbeast.png"
};
// Dải AMMO cố định theo súng (gán tay, áp dụng cho mọi skin): mã gốc => tên file trong skin/HUD (không có .png)
window.HUD_FIREBAR={
  "famasg2_novalance": "AMMO_3RepeatFireON"   // FAMAS G2-Nova Lance: bắn loạt 3 viên
};
