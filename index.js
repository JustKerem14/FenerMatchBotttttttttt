// ====================
// DISCORD BOT
// ====================
const { Client, GatewayIntentBits } = require("discord.js");
const axios = require("axios");

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages]
});

const CHANNEL_ID = "1462574243408515273";
const FB_ID = 611;

// Türkçe ek
function ekGetir(isim) {
  const sesli = "aeıioöuü";
  let sonSesli = "a";
  for (let i = isim.length - 1; i >= 0; i--) {
    if (sesli.includes(isim[i].toLowerCase())) {
      sonSesli = isim[i].toLowerCase();
      break;
    }
  }
  if ("aı".includes(sonSesli)) return isim + "'ın";
  if ("ei".includes(sonSesli)) return isim + "'in";
  if ("ou".includes(sonSesli)) return isim + "'un";
  if ("öü".includes(sonSesli)) return isim + "'ün";
  return isim + "'ın";
}

function dakikaFormatla(time) {
  if (time.extra !== null && time.extra !== undefined) {
    return `${time.elapsed}+${time.extra}`;
  }
  return `${time.elapsed}`;
}

let sent = {
  oneHour: false,
  halfHour: false,
  eleven: false,
  start: false,
  ht: false,
  sh: false,
  ft: false
};

let lastEventId = null;

async function checkMatch() {
  try {
    const res = await axios.get("https://v3.football.api-sports.io/fixtures", {
      params: { team: FB_ID, next: 1 },
      headers: { "x-apisports-key": process.env.API_KEY }
    });

    const match = res.data.response[0];
    if (!match) return;

    const channel = await client.channels.fetch(CHANNEL_ID);

    const now = new Date();
    const matchTime = new Date(match.fixture.date);
    const diffMin = Math.round((matchTime - now) / 60000);

    if (diffMin <= 60 && diffMin > 30 && !sent.oneHour) {
      await channel.send("⏰\nFenerin Maçına 1 Saat Kaldı!!!!!");
      sent.oneHour = true;
    }

    if (diffMin <= 30 && diffMin > 0 && !sent.halfHour) {
      await channel.send("⏰\nFenerin Maçına 30 Dakika Kaldı!!!!!");
      sent.halfHour = true;
    }

    if (match.lineups && match.lineups.length > 0 && !sent.eleven) {
      const fener = match.lineups.find(t => t.team.id === FB_ID);
      if (fener) {
        let msg = "📋\nFenerbahçe İlk 11'i Açıklandı\n\n";
        fener.startXI.forEach(p => msg += `${p.player.name}\n`);
        await channel.send(msg);
        sent.eleven = true;
      }
    }

    const status = match.fixture.status.short;

    if (status === "1H" && !sent.start) {
      await channel.send("⚽\nMaç Başlıyor, Başarılar Fenerbahçe!");
      sent.start = true;
    }

    if (status === "HT" && !sent.ht) {
      const rakip =
        match.teams.home.id === FB_ID
          ? match.teams.away.name
          : match.teams.home.name;

      await channel.send(
        `İlk Yarı Bitti\nFenerbahçe ${match.goals.home}-${match.goals.away} ${rakip}`
      );
      sent.ht = true;
    }

    if (status === "2H" && !sent.sh) {
      await channel.send("İkinci Yarı Başladı, Başarılar Fenerbahçe!");
      sent.sh = true;
    }

    if (!["1H", "2H"].includes(status)) return;

    const liveRes = await axios.get("https://v3.football.api-sports.io/fixtures", {
      params: { id: match.fixture.id },
      headers: { "x-apisports-key": process.env.API_KEY }
    });

    const live = liveRes.data.response[0];
    const events = live.events || [];
    if (events.length === 0) return;

    const e = events[events.length - 1];
    if (e.id === lastEventId) return;
    lastEventId = e.id;

    const dakika = `${dakikaFormatla(e.time)}'`;
    const rakip =
      live.teams.home.id === FB_ID
        ? live.teams.away.name
        : live.teams.home.name;

    const score = `Fenerbahçe ${live.goals.home}-${live.goals.away} ${rakip}`;
    const pName = e.player?.name || "Bilinmiyor";
    const pNum = e.player?.number ? ` #${e.player.number}` : "";

    if (e.type === "Goal") {
      if (e.detail === "Missed Penalty") {
        await channel.send(`${dakika}\nPenaltı Kaçtı...\n${pName}${pNum}`);
      } else if (e.detail === "Own Goal") {
        await channel.send(
          `${dakika}\nGOOOOOOOOOOOLLLLLL\n${pName}${pNum} (K.K.)\n\n${score}`
        );
      } else if (e.team.id === FB_ID) {
        await channel.send(
          `${dakika}\nGOOOOOOOOOOOLLLLLL\n${score}\n\n${pName}${pNum}`
        );
      } else {
        await channel.send(
          `${dakika}\nGol ${rakip}\n${score}\n\n${pName}${pNum}`
        );
      }
    }

    if (e.type === "Var" && e.detail.includes("Goal cancelled")) {
      if (e.team.id === FB_ID) {
        await channel.send(
          `${dakika}\nGol İptal...\nFenerbahçe'mizin Hevesi Yarıda Kaldı...`
        );
      } else {
        await channel.send(
          `${dakika}\nGOL İPTAL!\n${ekGetir(rakip)} Golü İptal Edildi.`
        );
      }
    }

    if (e.type === "Card") {
      if (e.detail.includes("Yellow")) {
        await channel.send(`${dakika}\nSARI KART\n${pName}${pNum}`);
      } else {
        await channel.send(`${dakika}\nKIRMIZI KART!\n${pName}${pNum}`);
      }
    }

    if (e.type === "Var" && e.detail.includes("Penalty")) {
      if (e.team.id === FB_ID) {
        await channel.send(`${dakika}\nFenerbahçe Beyaz Noktaya Doğru Gidiyor!`);
      } else {
        await channel.send(`${dakika}\n${rakip} Penaltı Kazandı\n${score}`);
      }
    }

    if (status === "FT" && !sent.ft) {
      const finalScore = `Fenerbahçe ${match.goals.home}-${match.goals.away} ${rakip}`;
      await channel.send(`Maç Sona Erdi\n\n${finalScore}`);

      if (match.goals.home > match.goals.away) {
        await channel.send("FENERBAHÇE KAZANDI!!! 🟡🔵");
      } else if (match.goals.home === match.goals.away) {
        await channel.send("BERABERE KALDIK.");
      } else {
        await channel.send("MAÇI KAYBETTİK...");
      }
      sent.ft = true;
    }

  } catch (err) {
    console.log("Hata:", err.message);
  }
}

client.once("ready", () => {
  console.log("Bot Aktif 🟡🔵");
  setInterval(checkMatch, 60000);
});

client.login(process.env.TOKEN);
