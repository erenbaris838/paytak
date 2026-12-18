// Paytak 11.0 strings: Snowy Peak and Clock Tower. Merged into PAYTAK_LANGS.
(function () {
const L = {
en: { lv_snow: "Snowy Peak", lv_clock: "Clock Tower", sIce: "Ice is slippery!\nYou keep sliding", sSled: "Slide down the run\nand fly off the jump!", sCrank: "Turn the crank:\nthe bridge comes up" },
tr: { lv_snow: "Karlı Zirve", lv_clock: "Saat Kulesi", sIce: "Buz kaygandır!\nKaymaya devam edersin", sSled: "Pistten kay ve\nrampadan uç!", sCrank: "Kolu çevir:\nköprü yükselir" },
de: { lv_snow: "Schneegipfel", lv_clock: "Uhrturm", sIce: "Eis ist glatt!\nDu rutschst weiter", sSled: "Rutsch die Bahn hinab\nund flieg über die Schanze!", sCrank: "Dreh die Kurbel:\ndie Brücke kommt hoch" },
es: { lv_snow: "Pico Nevado", lv_clock: "Torre del Reloj", sIce: "¡El hielo resbala!\nSigues deslizándote", sSled: "¡Baja por la pista\ny vuela en el salto!", sCrank: "Gira la manivela:\nel puente sube" },
fr: { lv_snow: "Pic Enneigé", lv_clock: "Tour de l'Horloge", sIce: "La glace, ça glisse !\nTu continues de glisser", sSled: "Descends la piste\net envole-toi du tremplin !", sCrank: "Tourne la manivelle :\nle pont monte" },
it: { lv_snow: "Picco Innevato", lv_clock: "Torre dell'Orologio", sIce: "Il ghiaccio scivola!\nContinui a scivolare", sSled: "Scendi lungo la pista\ne vola dal trampolino!", sCrank: "Gira la manovella:\nil ponte sale" },
pt: { lv_snow: "Pico Nevado", lv_clock: "Torre do Relógio", sIce: "O gelo escorrega!\nVocê continua deslizando", sSled: "Desça a pista\ne voe da rampa!", sCrank: "Gire a manivela:\na ponte sobe" },
ru: { lv_snow: "Снежная вершина", lv_clock: "Часовая башня", sIce: "Лёд скользкий!\nТы продолжаешь скользить", sSled: "Скатись по трассе\nи прыгни с трамплина!", sCrank: "Крути ворот:\nмост поднимется" },
ja: { lv_snow: "雪の山頂", lv_clock: "時計塔", sIce: "氷はすべる！\n止まれないよ", sSled: "コースをすべり降りて\nジャンプ台から飛べ！", sCrank: "ハンドルを回すと\n橋が上がる" },
zh: { lv_snow: "雪峰", lv_clock: "钟楼", sIce: "冰面很滑！\n你会一直滑行", sSled: "沿雪道滑下\n从跳台飞出去！", sCrank: "转动摇柄：\n桥会升起" }
};
const P = window.PAYTAK_LANGS || {};
for (const k in L) if (P[k]) Object.assign(P[k], L[k]);
})();
