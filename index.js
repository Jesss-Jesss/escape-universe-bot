require("dotenv").config();
const { 
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ThreadAutoArchiveDuration,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ChannelType,
  PermissionsBitField
} = require("discord.js");
const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates
  ]
});

const AI_CHANNEL_ID = process.env.AI_CHANNEL_ID;

// ---------------------------------------
// Bot ready
// ---------------------------------------
client.once("clienrReady", async () => {
  console.log(`Bot is online als ${client.user.tag}`);
  
  const channel = await client.channels.fetch(AI_CHANNEL_ID);

  // 🟢 Welcome Embed met taalknoppen + start thread
  const embed = new EmbedBuilder()
    .setTitle("🌟 Meet EscapeBot!")
    .setDescription(`
Hello! I’m **EscapeBot**, your friendly assistant for the Escape Universe server.  

I can help you with:
- Most questions about the server and escape rooms  
- General chat about your day or anything fun  
- Tips about games and events  
- Friendly reminders: EscapeBot can make mistakes. Always check important info  

Feel free to ask anything!
`)
    .setColor("#29AB87")
    .setFooter({ text: "EscapeBot • Your friendly server assistant" });

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("lang_en").setLabel("English").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId("lang_zh").setLabel("中文").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId("lang_hi").setLabel("हिंदी").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId("lang_ar").setLabel("العربية").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId("lang_nl").setLabel("Nederlands").setStyle(ButtonStyle.Primary)
  );

  const row2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("start_speak").setLabel("Start to Speak").setStyle(ButtonStyle.Success)
  );

  await channel.send({ embeds: [embed], components: [row, row2] });
});

// ---------------------------------------
// Interaction Create (Buttons + Modals)
// ---------------------------------------
client.on("interactionCreate", async (interaction) => {
  if (!interaction.isButton() && !interaction.isModalSubmit()) return;
  const guild = interaction.guild;
  const user = interaction.user;

  // ------------------------
  // Start thread (start_speak)
  // ------------------------
if (interaction.customId === "start_speak") {

  await interaction.deferReply({ flags: 64 }); // ephemeral

  const channel = await interaction.channel.fetch();
  const threadName = `Chat-${interaction.user.username}`;

  let thread = channel.threads.cache.find(t => t.name === threadName);

  if (!thread) {
    const msg = await channel.send("⠀");
    thread = await msg.startThread({
      name: threadName,
      autoArchiveDuration: 60
    });

    setTimeout(() => msg.delete().catch(() => {}), 500);
  }

  await thread.send(
`👋 Hi <@${interaction.user.id}>! 🤖✨

What would you like to talk about today?
You can ask me anything about the server, escape rooms, or just chat! 😄`
  );

  const linkButton = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setLabel("Go to your chat 💬")
      .setStyle(ButtonStyle.Link)
      .setURL(`https://discord.com/channels/${interaction.guild.id}/${thread.id}`)
  );

  await interaction.editReply({
    content: "🎉 Your private thread has been created!",
    components: [linkButton]
  });
}

  // ------------------------
  // Language buttons
  // ------------------------
  const langMap = {
    lang_en: `Hello! I’m **EscapeBot**, your friendly assistant for the Escape Universe server. ...`,
    lang_nl: `Hallo! Ik ben **EscapeBot**, jouw vriendelijke assistent voor de Escape Universe server. ...`,
    lang_zh: `你好！我是 **EscapeBot**，Escape Universe 服务器的友好助手。...`,
    lang_hi: `नमस्ते! मैं **EscapeBot** हूँ, आपका मित्रवत सहायक Escape Universe सर्वर के लिए।...`,
    lang_ar: `مرحبًا! أنا **EscapeBot**، مساعدك الودود لخادم Escape Universe. ...`
  };

  if (interaction.isButton() && langMap[interaction.customId]) {
    const newEmbed = new EmbedBuilder()
      .setTitle("🌟 Meet EscapeBot!")
      .setDescription(langMap[interaction.customId])
      .setColor("#29AB87")
      .setFooter({ text: "EscapeBot • Your friendly server assistant" });
    return interaction.update({ embeds: [newEmbed] });
  }

  // ------------------------
  // Create Call knop
  // ------------------------
  if (interaction.isButton() && interaction.customId === "create_call") {
    const modal = new ModalBuilder()
      .setCustomId("call_modal")
      .setTitle("Create Escape Call");

    const playersInput = new TextInputBuilder()
      .setCustomId("players")
      .setLabel("Hoeveel spelers moeten er in de call?")
      .setStyle(TextInputStyle.Short)
      .setRequired(true);

    modal.addComponents(new ActionRowBuilder().addComponents(playersInput));
    return interaction.showModal(modal);
  }

  // ------------------------
  // Modal Submit: Call aanmaken
  // ------------------------
  if (interaction.isModalSubmit() && interaction.customId === "call_modal") {
    const amount = parseInt(interaction.fields.getTextInputValue("players"));
    if (isNaN(amount) || amount <= 0)
      return interaction.reply({ content: "❌ Voer een geldig aantal spelers in.", ephemeral: true });

    // Voice channel
    const voice = await guild.channels.create({
      name: `Escape Call - ${user.username}`,
      type: ChannelType.GuildVoice,
      userLimit: amount,
      parent: "1480231600057749688"
    });

    // Beheer kanaal
    const management = await guild.channels.create({
      name: `call-beheer-${user.username}`,
      type: ChannelType.GuildText,
      parent: "1480231600057749688",
      permissionOverwrites: [
        { id: user.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.ReadMessageHistory] },
        { id: guild.id, deny: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages] }
      ]
    });

    const managementEmbed = new EmbedBuilder()
      .setTitle(`🎮 Call Beheer - ${user.username}`)
      .setDescription(`Voice channel: ${voice.name}\nMax spelers: ${amount}\nBeheer dit kanaal met de knoppen hieronder.`)
      .setColor("#228B22");

    const managementButtons = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("delete_call").setLabel("Delete Call").setStyle(ButtonStyle.Danger)
    );

    await management.send({ embeds: [managementEmbed], components: [managementButtons] });

    client.calls = client.calls || new Map();
    client.calls.set(user.id, { voice, management });

    return interaction.reply({ content: `📞 Call aangemaakt: ${voice.name}`, ephemeral: true });
  }

  // ------------------------
  // Call Beheer buttons (kick/delete)
  // ------------------------
  const callData = client.calls?.get(user.id);
  if (!callData) return;
  const { voice: callVoiceChannel, management: callManagementChannel } = callData;

  switch (interaction.customId) {
    case "delete_call":
      const confirmRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId("delete_yes").setLabel("Yes").setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId("delete_no").setLabel("No").setStyle(ButtonStyle.Secondary)
      );
      await interaction.reply({ content: "Weet je het zeker?", components: [confirmRow], ephemeral: true });
      break;
    case "delete_yes":
      await callVoiceChannel.delete().catch(() => {});
      await callManagementChannel.delete().catch(() => {});
      client.calls.delete(user.id);
      await interaction.update({ content: "✅ Call verwijderd!", components: [] });
      break;
    case "delete_no":
      await interaction.update({ content: "✅ Call blijft actief!", components: [] });
      break;
  }
});

// ---------------------------------------
// AI in threads
// ---------------------------------------
client.on("messageCreate", async (message) => {
  if (message.author.bot) return;
  if (!message.channel.isThread()) return;

  try {
    await message.channel.sendTyping();
    const response = await fetch("http://localhost:11434/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "phi3",
        messages: [
          { role: "system", content: `You are EscapeBot 🤖✨, friendly server assistant ...` },
          { role: "user", content: message.content }
        ],
        stream: false
      })
    });

    const data = await response.json();
    await message.channel.send(`**EscapeBot:** ${data.message.content}`);
  } catch (err) {
    console.error(err);
    message.reply("AI error 😢");
  }
});

// ---------------------------------------
// Verwijder berichten in AI channel
// ---------------------------------------
client.on("messageCreate", async (message) => {
  if (message.channel.id !== AI_CHANNEL_ID) return;
  if (message.author.id === client.user.id) return;

  setTimeout(async () => {
    try { await message.delete(); } catch {}
  }, 1000);
});

client.login(process.env.TOKEN);