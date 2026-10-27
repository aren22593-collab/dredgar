import type { Language } from "./translations";

/**
 * Privacy policy shown at /privacy. A TEMPLATE: a lawyer must check it
 * against the Law of the Republic of Armenia "On Protection of Personal Data"
 * (health data is a special category) and fill in the [bracketed] details
 * before the site goes live. The Armenian text should also be read by a
 * native speaker.
 *
 * {{clinicName}}, {{clinicAddress}}, {{clinicPhone}} and {{retentionYears}}
 * come from Settings (see fillPolicyText).
 *
 * The version is stored with every consent in the client's consent journal.
 * Change it (and add a line to PRIVACY_POLICY_HISTORY) whenever the text
 * changes in substance: consents given under an older version are marked so
 * in the client card.
 */
export const PRIVACY_POLICY_VERSION = "2026-10-18";

export const PRIVACY_POLICY_HISTORY: Array<{ version: string; summary: string }> = [
  { version: "2026-10-17", summary: "First version: booking, reminders, offers with consent." },
  {
    version: "2026-10-18",
    summary:
      "Separate consents for before/after photos and for the portfolio, retention period, access log, encrypted backups, how to use your rights."
  }
];

type PolicySection = { title: string; paragraphs: string[] };

export type PrivacyPolicyText = {
  title: string;
  draftNotice: string;
  updated: string;
  back: string;
  sections: PolicySection[];
};

export const privacyPolicy: Record<Language, PrivacyPolicyText> = {
  ru: {
    title: "Политика конфиденциальности",
    draftNotice:
      "Текст должен проверить юрист. Это шаблон: до публикации юрист сверит его с Законом РА «О защите персональных данных», а данные в [квадратных скобках] будут заполнены.",
    updated: "Редакция от 18.10.2026",
    back: "На главную",
    sections: [
      {
        title: "1. Кто обрабатывает ваши данные",
        paragraphs: [
          "Оператор персональных данных — {{clinicName}} ([ФИО врача / название организации], [ИНН / ՀՎՀՀ]), адрес: {{clinicAddress}}, телефон: {{clinicPhone}}, e-mail: [e-mail]. Далее — «клиника»."
        ]
      },
      {
        title: "2. Какие данные мы обрабатываем",
        paragraphs: [
          "Контактные данные и запись: имя, фамилия, номер телефона, выбранные услуги, дата и время визита, комментарий, удобный канал связи (SMS, WhatsApp или Telegram), язык сайта, ваши ответы на напоминания (придёте или нет, причина отмены).",
          "Медицинские данные — особая категория персональных данных: история процедур (препараты, дозировки, зоны), заметки врача, документы. Дата рождения — если вы её сообщили.",
          "Фотографии «до/после» — только с вашего отдельного согласия. Публикация ваших фото в портфолио на сайте — только с ещё одного, отдельного согласия.",
          "Журнал согласий: какое согласие, когда, через какой канал и по какой редакции этой политики вы дали или отозвали."
        ]
      },
      {
        title: "3. Зачем",
        paragraphs: [
          "Записать вас на приём, подтвердить запись, напомнить о визите и узнать, придёте ли вы, ответить на ваши сообщения.",
          "Вести историю процедур, чтобы лечение было безопасным и последовательным.",
          "Поздравления и специальные предложения — только если вы на это отдельно согласились. Клиенты, которых об этом не спрашивали, их не получают. Отказаться можно в любой момент: ответьте STOP на любое наше сообщение."
        ]
      },
      {
        title: "4. Основания",
        paragraphs: [
          "Ваше согласие в соответствии с Законом Республики Армения «О защите персональных данных»: согласие на обработку данных (при записи), отдельно — на фото «до/после», отдельно — на публикацию фото в портфолио, отдельно — на поздравления и предложения. Любое согласие можно отозвать; это не влияет на законность обработки до отзыва. [Юрист: проверить форму согласия на обработку медицинских данных.]"
        ]
      },
      {
        title: "5. Кто имеет доступ",
        paragraphs: [
          "К данным клиентов имеет доступ только врач (администратор клиники) по паролю. Каждый просмотр, изменение, выгрузка и удаление данных клиента записывается в журнал действий: кто, когда и что сделал.",
          "Мы не продаём данные и не передаём их для рекламы. Для работы сервиса данные проходят через: хостинг-провайдера сайта [название, страна]; Google Calendar (имя, услуги и время визита — в календаре врача); Telegram (уведомления врачу, а также сообщения вам, если вы подключили бота); WhatsApp (Meta) — если вы выбрали WhatsApp; сервис SMS Gateway (sms-gate.app) и мобильного оператора — SMS отправляются с телефона клиники."
        ]
      },
      {
        title: "6. Сколько мы храним данные",
        paragraphs: [
          "Пока вы остаётесь клиентом клиники. Если у вас не было визитов больше {{retentionYears}} лет, ваши данные пересматриваются: их удаляют или обезличивают, если они больше не нужны и закон не требует их хранить.",
          "Медицинские записи — [срок по законодательству РА]. Журнал согласий хранится столько же, сколько данные, к которым относится согласие. Журнал действий — [срок].",
          "Резервные копии делаются ежедневно, хранятся 30 дней и зашифрованы."
        ]
      },
      {
        title: "7. Как мы защищаем данные",
        paragraphs: [
          "Сайт работает только по защищённому соединению (HTTPS). Админка закрыта паролем. Фотографии клиентов хранятся вне публичной части сайта и видны только врачу; в портфолио попадают только фото клиентов, давших отдельное согласие, и исчезают с сайта сразу после отзыва согласия. Резервные копии зашифрованы и без ключа не читаются."
        ]
      },
      {
        title: "8. Ваши права и как ими воспользоваться",
        paragraphs: [
          "Вы можете: узнать, какие данные о вас хранятся, и получить их копию файлом (включая фотографии); исправить неточные данные; потребовать удалить данные — запись в карточке, фото, заметки и история процедур удаляются, а записи на приём остаются в статистике без имени и телефона; отозвать любое согласие.",
          "Как: позвоните или напишите по номеру {{clinicPhone}}, на [e-mail] или обратитесь в клинику по адресу {{clinicAddress}}. Мы можем попросить подтвердить, что запрос делаете именно вы. Ответим в срок, установленный законом [юрист: указать срок].",
          "Отказаться от поздравлений и предложений можно сразу: ответьте STOP на любое наше сообщение.",
          "Вы также можете обратиться в Агентство по защите персональных данных Министерства юстиции Республики Армения."
        ]
      },
      {
        title: "9. Файлы в вашем браузере",
        paragraphs: [
          "Сайт запоминает в вашем браузере только выбранный язык. Рекламных и аналитических трекеров нет."
        ]
      },
      {
        title: "10. Изменения политики",
        paragraphs: [
          "При изменении политики появляется новая редакция с новой датой. С каждым согласием сохраняется редакция, по которой оно дано. При существенных изменениях мы попросим согласие заново при следующей записи."
        ]
      }
    ]
  },
  hy: {
    title: "Գաղտնիության քաղաքականություն",
    draftNotice:
      "Տեքստը պետք է ստուգի իրավաբանը։ Սա ձևանմուշ է. հրապարակելուց առաջ իրավաբանը այն կհամեմատի «Անձնական տվյալների պաշտպանության մասին» ՀՀ օրենքի հետ, իսկ [քառակուսի փակագծերում] տվյալները կլրացվեն։",
    updated: "Խմբագրված է 18.10.2026",
    back: "Գլխավոր էջ",
    sections: [
      {
        title: "1. Ով է մշակում Ձեր տվյալները",
        paragraphs: [
          "Անձնական տվյալների մշակողն է {{clinicName}}-ը ([բժշկի անուն-ազգանունը / կազմակերպության անվանումը], [ՀՎՀՀ]), հասցե՝ {{clinicAddress}}, հեռախոս՝ {{clinicPhone}}, էլ. փոստ՝ [էլ. փոստ]։ Այսուհետ՝ «կլինիկա»։"
        ]
      },
      {
        title: "2. Ինչ տվյալներ ենք մշակում",
        paragraphs: [
          "Կոնտակտային տվյալներ և գրանցում՝ անուն, ազգանուն, հեռախոսահամար, ընտրված ծառայություններ, այցի ամսաթիվ և ժամ, մեկնաբանություն, կապի նախընտրած եղանակ (SMS, WhatsApp կամ Telegram), կայքի լեզուն, հիշեցումներին Ձեր պատասխանները (կգաք, թե ոչ, չեղարկման պատճառը)։",
          "Բժշկական տվյալներ՝ անձնական տվյալների հատուկ կատեգորիա. պրոցեդուրաների պատմություն (պատրաստուկներ, դեղաչափեր, գոտիներ), բժշկի նշումներ, փաստաթղթեր։ Ծննդյան ամսաթիվ՝ եթե հայտնել եք այն։",
          "«Մինչև/հետո» լուսանկարներ՝ միայն Ձեր առանձին համաձայնությամբ։ Ձեր լուսանկարների հրապարակումը կայքի պորտֆոլիոյում՝ միայն ևս մեկ, առանձին համաձայնությամբ։",
          "Համաձայնությունների մատյան՝ որ համաձայնությունը, երբ, որ ալիքով և այս քաղաքականության որ խմբագրությամբ եք տվել կամ հետ վերցրել։"
        ]
      },
      {
        title: "3. Ինչի համար",
        paragraphs: [
          "Ձեզ ընդունելության գրանցելու, գրանցումը հաստատելու, այցի մասին հիշեցնելու և Ձեր գալը ճշտելու, ինչպես նաև Ձեր հաղորդագրություններին պատասխանելու համար։",
          "Պրոցեդուրաների պատմությունը վարելու համար, որպեսզի բուժումն անվտանգ և հետևողական լինի։",
          "Շնորհավորանքներ և հատուկ առաջարկներ՝ միայն եթե Դուք առանձին համաձայնել եք։ Այն հաճախորդները, որոնց դա չի հարցվել, դրանք չեն ստանում։ Կարող եք հրաժարվել ցանկացած պահի՝ մեր ցանկացած հաղորդագրությանը պատասխանելով STOP։"
        ]
      },
      {
        title: "4. Հիմքերը",
        paragraphs: [
          "Ձեր համաձայնությունը՝ համաձայն «Անձնական տվյալների պաշտպանության մասին» ՀՀ օրենքի. համաձայնություն տվյալների մշակմանը (գրանցման ժամանակ), առանձին՝ «մինչև/հետո» լուսանկարներին, առանձին՝ պորտֆոլիոյում լուսանկարների հրապարակմանը, առանձին՝ շնորհավորանքներին և առաջարկներին։ Ցանկացած համաձայնություն կարելի է հետ վերցնել, ինչը չի ազդում մինչ այդ կատարված մշակման օրինականության վրա։ [Իրավաբան՝ ստուգել բժշկական տվյալների մշակման համաձայնության ձևը։]"
        ]
      },
      {
        title: "5. Ով ունի հասանելիություն",
        paragraphs: [
          "Հաճախորդների տվյալներին գաղտնաբառով հասանելիություն ունի միայն բժիշկը (կլինիկայի ադմինիստրատորը)։ Հաճախորդի տվյալների յուրաքանչյուր դիտում, փոփոխություն, ներբեռնում և ջնջում գրանցվում է գործողությունների մատյանում՝ ով, երբ և ինչ է արել։",
          "Մենք չենք վաճառում և գովազդի համար չենք փոխանցում Ձեր տվյալները։ Ծառայության աշխատանքի համար տվյալներն անցնում են՝ կայքի հոսթինգ մատակարարի [անվանում, երկիր], Google Calendar-ի (անունը, ծառայությունները և այցի ժամը՝ բժշկի օրացույցում), Telegram-ի (ծանուցումներ բժշկին, ինչպես նաև հաղորդագրություններ Ձեզ, եթե միացրել եք բոտը), WhatsApp-ի (Meta)՝ եթե ընտրել եք WhatsApp, SMS Gateway ծառայության (sms-gate.app) և բջջային օպերատորի միջոցով՝ SMS-ները ուղարկվում են կլինիկայի հեռախոսից։"
        ]
      },
      {
        title: "6. Որքան ժամանակ ենք պահում տվյալները",
        paragraphs: [
          "Քանի դեռ կլինիկայի հաճախորդ եք։ Եթե {{retentionYears}} տարուց ավելի այց չեք ունեցել, Ձեր տվյալները վերանայվում են. դրանք ջնջվում կամ անանունացվում են, եթե այլևս պետք չեն և օրենքը չի պահանջում պահել։",
          "Բժշկական գրառումները՝ [ՀՀ օրենսդրությամբ սահմանված ժամկետ]։ Համաձայնությունների մատյանը պահվում է այնքան, որքան այն տվյալները, որոնց վերաբերում է համաձայնությունը։ Գործողությունների մատյանը՝ [ժամկետ]։",
          "Պահուստային պատճենները ստեղծվում են ամեն օր, պահվում են 30 օր և գաղտնագրված են։"
        ]
      },
      {
        title: "7. Ինչպես ենք պաշտպանում տվյալները",
        paragraphs: [
          "Կայքն աշխատում է միայն պաշտպանված կապով (HTTPS)։ Ադմինիստրատորի բաժինը փակված է գաղտնաբառով։ Հաճախորդների լուսանկարները պահվում են կայքի հրապարակային մասից դուրս և տեսանելի են միայն բժշկին. պորտֆոլիոյում հայտնվում են միայն առանձին համաձայնություն տված հաճախորդների լուսանկարները և անհետանում են կայքից համաձայնությունը հետ վերցնելուց անմիջապես հետո։ Պահուստային պատճենները գաղտնագրված են և առանց բանալու չեն կարդացվում։"
        ]
      },
      {
        title: "8. Ձեր իրավունքները և ինչպես օգտվել դրանցից",
        paragraphs: [
          "Դուք կարող եք՝ իմանալ, թե ինչ տվյալներ են պահվում Ձեր մասին, և ստանալ դրանց պատճենը ֆայլով (ներառյալ լուսանկարները). ուղղել ոչ ճշգրիտ տվյալները. պահանջել ջնջել տվյալները՝ քարտը, լուսանկարները, նշումները և պրոցեդուրաների պատմությունը ջնջվում են, իսկ ընդունելության գրանցումները մնում են վիճակագրությունում՝ առանց անվան և հեռախոսի. հետ վերցնել ցանկացած համաձայնություն։",
          "Ինչպես՝ զանգահարեք կամ գրեք {{clinicPhone}} համարով, [էլ. փոստ] հասցեով կամ դիմեք կլինիկա՝ {{clinicAddress}}։ Կարող ենք խնդրել հաստատել, որ հարցումը հենց Դուք եք անում։ Կպատասխանենք օրենքով սահմանված ժամկետում [իրավաբան՝ նշել ժամկետը]։",
          "Շնորհավորանքներից և առաջարկներից կարող եք հրաժարվել անմիջապես՝ մեր ցանկացած հաղորդագրությանը պատասխանելով STOP։",
          "Կարող եք նաև դիմել ՀՀ արդարադատության նախարարության Անձնական տվյալների պաշտպանության գործակալությանը։"
        ]
      },
      {
        title: "9. Ֆայլեր Ձեր դիտարկիչում",
        paragraphs: [
          "Կայքը Ձեր դիտարկիչում հիշում է միայն ընտրված լեզուն։ Գովազդային և վերլուծական հետագծողներ չկան։"
        ]
      },
      {
        title: "10. Քաղաքականության փոփոխությունները",
        paragraphs: [
          "Քաղաքականությունը փոխելիս հայտնվում է նոր խմբագրություն՝ նոր ամսաթվով։ Յուրաքանչյուր համաձայնության հետ պահվում է այն խմբագրությունը, որով այն տրվել է։ Էական փոփոխությունների դեպքում հաջորդ գրանցման ժամանակ կրկին կխնդրենք Ձեր համաձայնությունը։"
        ]
      }
    ]
  },
  en: {
    title: "Privacy policy",
    draftNotice:
      "A lawyer must review this text. It is a template: before publication a lawyer will check it against the Armenian Law on Protection of Personal Data, and the details in [square brackets] will be filled in.",
    updated: "Version of 18.10.2026",
    back: "Home",
    sections: [
      {
        title: "1. Who processes your data",
        paragraphs: [
          "The data controller is {{clinicName}} ([doctor's name / company name], [tax ID]), address: {{clinicAddress}}, phone: {{clinicPhone}}, e-mail: [e-mail] (the \"clinic\")."
        ]
      },
      {
        title: "2. What data we process",
        paragraphs: [
          "Contact and booking data: first and last name, phone number, chosen services, date and time of the visit, comment, preferred channel (SMS, WhatsApp or Telegram), the site language, your answers to reminders (whether you will come, the reason for cancelling).",
          "Medical data, a special category of personal data: procedure history (products, doses, areas), the doctor's notes, documents. Date of birth, if you gave it.",
          "Before/after photos, only with your separate consent. Showing your photos in the portfolio on the website, only with another, separate consent.",
          "The consent journal: which consent, when, through which channel and under which version of this policy you gave or withdrew it."
        ]
      },
      {
        title: "3. Why",
        paragraphs: [
          "To book your appointment, confirm it, remind you of the visit and ask whether you will come, and to answer your messages.",
          "To keep your procedure history so that treatment is safe and consistent.",
          "Greetings and special offers, only if you agreed to them separately. Clients who were never asked do not get them. You can opt out at any time: reply STOP to any of our messages."
        ]
      },
      {
        title: "4. Legal basis",
        paragraphs: [
          "Your consent under the Law of the Republic of Armenia on Protection of Personal Data: consent to data processing (when booking), separately to before/after photos, separately to showing photos in the portfolio, separately to greetings and offers. Any consent can be withdrawn; this does not affect processing before the withdrawal. [Lawyer: check the form of consent for medical data.]"
        ]
      },
      {
        title: "5. Who has access",
        paragraphs: [
          "Only the doctor (the clinic's administrator) has access to client data, with a password. Every view, change, download and deletion of a client's data is recorded in the activity log: who did what and when.",
          "We do not sell your data or share it for advertising. To run the service, data passes through: the website hosting provider [name, country]; Google Calendar (name, services and visit time in the doctor's calendar); Telegram (notifications to the doctor, and messages to you if you connected the bot); WhatsApp (Meta), if you chose WhatsApp; the SMS Gateway service (sms-gate.app) and the mobile operator, as SMS are sent from the clinic's phone."
        ]
      },
      {
        title: "6. How long we keep data",
        paragraphs: [
          "As long as you are a client of the clinic. If you have had no visit for more than {{retentionYears}} years, your data is reviewed: it is deleted or anonymized if it is no longer needed and the law does not require keeping it.",
          "Medical records: [period required by Armenian law]. The consent journal is kept as long as the data the consent is about. The activity log: [period].",
          "Backups are made daily, kept for 30 days and encrypted."
        ]
      },
      {
        title: "7. How we protect data",
        paragraphs: [
          "The website works only over a secure connection (HTTPS). The admin area is password-protected. Client photos are stored outside the public part of the website and only the doctor can see them; only photos of clients who gave the separate consent appear in the portfolio, and they disappear from the website as soon as the consent is withdrawn. Backups are encrypted and cannot be read without the key."
        ]
      },
      {
        title: "8. Your rights and how to use them",
        paragraphs: [
          "You can: find out what data we hold about you and get a copy as a file (including photos); correct inaccurate data; have your data deleted (the card, photos, notes and procedure history are deleted, while appointments stay in the statistics without name or phone); withdraw any consent.",
          "How: call or write to {{clinicPhone}}, to [e-mail], or come to the clinic at {{clinicAddress}}. We may ask you to confirm that the request comes from you. We will answer within the time set by law [lawyer: state the period].",
          "You can stop greetings and offers right away: reply STOP to any of our messages.",
          "You can also contact the Personal Data Protection Agency of the Ministry of Justice of the Republic of Armenia."
        ]
      },
      {
        title: "9. Files in your browser",
        paragraphs: [
          "The website remembers only your chosen language in your browser. There are no advertising or analytics trackers."
        ]
      },
      {
        title: "10. Changes to this policy",
        paragraphs: [
          "When the policy changes, a new version with a new date is published. Each consent is stored with the version it was given under. After significant changes we will ask for your consent again at your next booking."
        ]
      }
    ]
  }
};

/** Fills the clinic details and the retention period from Settings. */
export function fillPolicyText(
  text: PrivacyPolicyText,
  clinic: { name: string; address: string; phone: string; retentionYears?: number }
): PrivacyPolicyText {
  const fill = (value: string) =>
    value
      .replaceAll("{{clinicName}}", clinic.name)
      .replaceAll("{{clinicAddress}}", clinic.address)
      .replaceAll("{{clinicPhone}}", clinic.phone)
      .replaceAll("{{retentionYears}}", String(clinic.retentionYears ?? 5));
  return {
    ...text,
    sections: text.sections.map((section) => ({
      title: fill(section.title),
      paragraphs: section.paragraphs.map(fill)
    }))
  };
}
