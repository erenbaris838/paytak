// Paytak 11.1 strings: inviting friends and rating the game. Merged into PAYTAK_LANGS.
(function () {
const L = {
en: { invite: "Invite friends", inviteMsg: "Let's play Paytak together! It's a free, wobbly co-op game: we grab, climb and throw each other across floating islands. {url}", rateQ: "Enjoying Paytak? A Store rating helps others find it.", rateBtn: "Rate", rateLater: "Later" },
tr: { invite: "Arkadaşlarını davet et", inviteMsg: "Hadi Paytak oynayalım! Ücretsiz, paytak paytak bir ortak oyun: uçan adalarda birbirimizi tutup tırmanıyor, fırlatıyoruz. {url}", rateQ: "Paytak'ı beğendin mi? Store'da puan ver, başkaları da bulsun.", rateBtn: "Puan ver", rateLater: "Sonra" },
de: { invite: "Freunde einladen", inviteMsg: "Lass uns zusammen Paytak spielen! Ein kostenloses, wackeliges Koop-Spiel: Wir packen, klettern und werfen uns gegenseitig über schwebende Inseln. {url}", rateQ: "Gefällt dir Paytak? Eine Bewertung im Store hilft anderen.", rateBtn: "Bewerten", rateLater: "Später" },
es: { invite: "Invitar amigos", inviteMsg: "¡Juguemos juntos a Paytak! Un juego cooperativo gratis y tambaleante: nos agarramos, trepamos y nos lanzamos por islas flotantes. {url}", rateQ: "¿Te gusta Paytak? Valóralo en la Store y ayuda a otros a encontrarlo.", rateBtn: "Valorar", rateLater: "Más tarde" },
fr: { invite: "Inviter des amis", inviteMsg: "Jouons ensemble à Paytak ! Un jeu coopératif gratuit et tout mou : on s'attrape, on grimpe et on se lance d'île volante en île volante. {url}", rateQ: "Tu aimes Paytak ? Note-le dans le Store pour aider les autres.", rateBtn: "Noter", rateLater: "Plus tard" },
it: { invite: "Invita amici", inviteMsg: "Giochiamo insieme a Paytak! Un gioco cooperativo gratuito e traballante: ci afferriamo, arrampichiamo e lanciamo tra isole volanti. {url}", rateQ: "Ti piace Paytak? Valutalo nello Store e aiuta altri a trovarlo.", rateBtn: "Valuta", rateLater: "Più tardi" },
pt: { invite: "Convidar amigos", inviteMsg: "Vamos jogar Paytak juntos! Um jogo cooperativo grátis e desengonçado: a gente se agarra, escala e se arremessa entre ilhas flutuantes. {url}", rateQ: "Curtindo o Paytak? Avalie na Store e ajude outros a encontrá-lo.", rateBtn: "Avaliar", rateLater: "Depois" },
ru: { invite: "Пригласить друзей", inviteMsg: "Давай сыграем в Paytak вместе! Бесплатная шатающаяся кооперативная игра: хватаемся, карабкаемся и бросаем друг друга между летающими островами. {url}", rateQ: "Нравится Paytak? Оцените в Store — так его найдут другие.", rateBtn: "Оценить", rateLater: "Позже" },
ja: { invite: "友だちを招待", inviteMsg: "いっしょに Paytak をあそぼう！無料のふにゃふにゃ協力ゲームで、浮かぶ島をつかんで登って投げ合おう。{url}", rateQ: "Paytak は楽しい？Store で評価すると他の人も見つけやすくなります。", rateBtn: "評価する", rateLater: "あとで" },
zh: { invite: "邀请好友", inviteMsg: "一起来玩 Paytak 吧！免费的摇摇晃晃合作游戏：在浮空岛上互相抓住、攀爬、抛来抛去。{url}", rateQ: "喜欢 Paytak 吗？去 Store 评个分，让更多人发现它。", rateBtn: "去评分", rateLater: "以后再说" }
};
const P = window.PAYTAK_LANGS || {};
for (const k in L) if (P[k]) Object.assign(P[k], L[k]);
})();
