(() => {
"use strict";
const faToEn = {
"آزمایش اتصال":"Test connection","آزمایش دستیار پژوهشگر":"Test research assistant","آماده":"Ready","آنچه هنوز نباید نتیجه‌گیری شود":"What should not be concluded yet","ابتدا یک مدل ذخیره کن":"Save a model first","اتصال به سرویس GKE":"Connect to GKE","اتصال مدل‌های هوش مصنوعی":"AI model connections","اتصال هنوز آزمایش نشده است.":"Connection has not been tested yet.","اتصال‌های ذخیره‌شده":"Saved connections","ارائه‌دهنده، نشانی API، مدل و کلید اختصاصی خودت را مدیریت و آزمایش کن.":"Manage and test your own provider, API endpoint, model and key.","ارتباط‌های نزدیک":"Related concepts","ارزیابی شواهد":"Evidence review","ارسال به مدل منتخب":"Send to selected model","از سال":"From year","اصل روش‌شناختی:":"Methodological principle:","اطلس تاریخی":"Historical atlas","اطلس تاریخی دانش":"Historical knowledge atlas","افزودن یا ویرایش اتصال":"Add or edit a connection","ایجاد حساب و دریافت کلید":"Create account and get key","بازه":"Range","برچسب مفاهیم":"Concept labels","تا سال":"To year","تاریخ":"Date","تاریخ ثبت یا بازهٔ گزارش‌شده الزاماً تاریخ پیدایش یا استمرار یک سنت نیست؛ دسته‌ها نیز ممکن است هم‌پوشانی داشته باشند.":"A recorded date or reported range is not necessarily the origin or duration of a tradition; categories may overlap.","تراکم زمانی بازه‌ها و رویدادها":"Temporal density of ranges and events","ترکیب دسته‌ها":"Category composition","تعداد گره":"Node count","تعویض کلید":"Rotate key","تفسیر داده":"Data interpretation","تفسیر رابطه:":"Relationship interpretation:","توزیع برچسب‌های موضوعی":"Topic label distribution","توزیع نوع رکورد در مجموعهٔ یکپارچه":"Record types in the unified collection","جزئیات ثبت تاریخی":"Historical record details","جملهٔ استخراج‌شده از چکیده، یک نامزد برای بررسی است؛ نه ادعای تأییدشده، نه واحد مستقل شواهد و نه نشانهٔ حمایت یا مخالفت پژوهش.":"A sentence extracted from an abstract is a review candidate, not a verified claim, an independent unit of evidence, or proof of support or opposition.","حداقل ارتباط":"Minimum link frequency","خانوادهٔ اسناد":"Document families","دادهٔ محلی":"Local data","در حال آماده‌سازی گراف…":"Preparing graph…","در حال بارگذاری…":"Loading…","دسته":"Category","دین و جنبش‌های دینی":"Religions and religious movements","دین و سنت‌های دینی":"Religions and religious traditions","ذخیرهٔ اتصال":"Save connection","ذخیرهٔ مدل":"Save model","رابطه":"Links","راهنمای این صفحه":"Page guide","روش رتبه‌بندی: —":"Ranking method: —","رویداد ثبت":"Recorded event","زبان‌ها":"Languages","شبکهٔ مفاهیم":"Concept network","شناسهٔ مدل":"Model ID","شکاف‌های پوشش شناخته‌شده":"Known coverage gaps","صف بررسی ادعاها":"Claim review queue","صف فعلی، جمله‌های نامزد ادعا را برای بررسی انسانی فهرست می‌کند.":"The current queue lists candidate claim sentences for human review.","طبقه‌بندی دانش":"Knowledge taxonomy","علوم و نظریه‌ها":"Sciences and theories","فارسی":"Persian","فرهنگ":"Culture","فرهنگ و سنت‌ها":"Culture and traditions","فضاهای کاری":"Workspaces","فضای پژوهش":"Research workspace","فلسفه":"Philosophy","فهرست دادهٔ فعلی":"Current data inventory","لاتین":"Latin","لغو حساب":"Revoke account","محیط پژوهش":"Research environment","مدل فعال":"Active model","مدل‌های هوش مصنوعی":"AI models","مشاهدهٔ اطلس تاریخی ←":"Open historical atlas ←","مفهوم":"Concept","مفهوم منتخب":"Selected concept","منابع متصل":"Connected sources","منابع واردشده در مجموعه":"Sources included in the collection","منشأ، نوع، زبان و محدودیت هر مجموعهٔ داده را جداگانه بررسی کنید.":"Review the provenance, type, language and limitations of each dataset separately.","میراث فرهنگی":"Cultural heritage","نام اتصال":"Connection name","نسبیت و گرانش":"Relativity and gravity","نشانی سرویس HTTPS":"HTTPS service URL","نشانی کامل API":"Full API endpoint","نقشهٔ دانش جهانی":"Global knowledge map","نمای چندبعدی از بازه‌های تاریخی، دسته‌ها، منابع و گسترهٔ جغرافیایی ثبت‌شده":"A multidimensional view of historical ranges, categories, sources and recorded geographic coverage","نمایش داده‌های پردازش‌شدهٔ موجود در پروژه":"Processed data currently available in the project","نیازمند توسعه":"Needs development","هر رابطه باید در متن منبع و زمینهٔ رشته‌ای خود بررسی شود.":"Every relationship should be assessed in the source text and its disciplinary context.","هر یال یعنی دو برچسب در یک رکورد هم‌زمان دیده شده‌اند؛ این به معنی رابطهٔ علّی، تأثیر تاریخی یا تأیید علمی نیست.":"Each edge means two labels co-occur in one record; it does not imply causation, historical influence or scientific validation.","همهٔ دسته‌ها":"All categories","همهٔ روابط":"All links","هم‌وقوعی در یک رکورد":"Co-occurrence in one record","هم‌وقوعی دو مفهوم در یک رکورد، به‌تنهایی به معنای علیت، تأثیر تاریخی، استنتاج یا تأیید علمی نیست.":"Co-occurrence of two concepts in one record does not by itself imply causation, historical influence, inference or scientific validation.","هنوز مدلی اضافه نشده است.":"No model has been added yet.","وضعیت اتصال بررسی نشده است.":"Connection status has not been checked.","وضعیت داده‌ها":"Data status","وضعیت صف بررسی":"Review queue status","پاسخ مدل پس از ارسال در این قسمت نمایش داده می‌شود.":"The model response will appear here after submission.","پاک‌کردن فرم":"Clear form","پروتکل API":"API protocol","پروژهٔ دانش جهانی":"Global knowledge project","پشتیبانی از APIهای سازگار و چند پروتکل":"Compatible APIs and multiple protocols","پوشش جغرافیایی ثبت‌ها":"Geographic coverage of records","پوشش منابع":"Source coverage","پوشش منابع و کیفیت داده":"Source coverage and data quality","پوشش منبعی":"Source coverage","پیام یا پرسش پژوهشی":"Research prompt or question","چطور اطلس تاریخی را تفسیر کنم؟":"How do I interpret the historical atlas?","چطور صف ادعاها را ارزیابی کنم؟":"How do I review the claim queue?","چطور کیفیت پوشش منابع را بررسی کنم؟":"How do I assess source coverage quality?","چطور گراف را بخوانم؟":"How do I read the graph?","چطور یک مدل جدید اضافه کنم؟":"How do I add a new model?","چینی":"Chinese","کارگاه ارزیابی شواهد":"Evidence review workspace","کاوش ساختار مفاهیم و هم‌وقوعی آن‌ها در اسناد موجود":"Explore concept structures and co-occurrence in available documents","کاوشگر مفهوم":"Concept explorer","کتابخانهٔ منابع":"Source library","کدهای زبان پرتکرار":"Most frequent language codes","کلید API":"API key","کلید API مدل را از داشبورد رسمی همان ارائه‌دهنده بساز؛ این کلید با GKE_API_TOKEN فرق دارد. لینک‌های رسمی:":"Create a model API key in the provider's official dashboard. This key is different from the GKE gateway token. Official links:","کلید تازهٔ GKE؛ آن را همین حالا ذخیره کنید":"New GKE key — save it now","کلید دسترسی شخصی":"Personal access key","کلید محرمانه":"Secret key","کلیدها در حافظهٔ نشست نگهداری می‌شوند.":"Keys are kept in session memory.","کپی کلید":"Copy key","گراف دانش":"Knowledge graph","گراف مبتنی بر دادهٔ واقعی پروژه":"Graph based on the project's actual data","گره":"Node","گرهٔ منتخب":"Selected node","یادآوری پوشش:":"Coverage reminder:","یونانی باستان":"Ancient Greek","۰ مدل":"0 models","۱۰۰":"100","۱۰۰۰":"1,000","۲ سند مشترک":"2 shared records","۲۰۰":"200","۲۵ سند مشترک":"25 shared records","۵۰ سند مشترک":"50 shared records","۵۰۰":"500","↻ بازخوانی داده":"↻ Refresh data","⇩ خروجی CSV":"⇩ Export CSV","⇩ خروجی JSON":"⇩ Export JSON","⇩ خروجی شبکه":"⇩ Export network","✦ تحلیل درگاه ابری":"✦ Cloud analysis","⤢ مرکزچین":"⤢ Fit graph",
"برای انتخاب گره کلیک کنید · برای جابه‌جایی بکشید · اسکرول برای بزرگ‌نمایی":"Click a node to select it · drag to move · scroll to zoom",
"مثلاً مدل پژوهشی من":"e.g. My research model","کلید را اینجا وارد کن":"Enter key here","یافتن در فضای پژوهش":"Search workspace","جست‌وجو در مفاهیم، آثار و تاریخ...":"Search concepts, works and history...","برای مثال: philosophy":"e.g. philosophy","پرسش، فرضیه یا دستور تحلیل را بنویس…":"Enter a question, hypothesis or analysis prompt…",
"بازنشانی":"Reset","بزرگ‌نمایی":"Zoom in","کوچک‌نمایی":"Zoom out","تنظیمات اتصال ابری":"Cloud connection settings","پروفایل پژوهشگر":"Research profile","گزینه‌ها":"Options","گراف تعاملی مفاهیم":"Interactive concept graph","ناوبری اصلی":"Main navigation",
"۱) روی یک گره کلیک کن تا مفهوم و همسایه‌هایش را در پنل کناری ببینی. ۲) گره‌ها را بکش، روی بوم بکشیدن انجام بده و با چرخ ماوس بزرگ‌نمایی کن. ۳) تعداد گره، حداقل هم‌وقوعی و بازهٔ سال را انتخاب کن؛ سپس «تحلیل درگاه ابری» را بزن. ۴) گره‌های بی‌پیوند را جداگانه فعال کن.":"1) Select a node to inspect its concept and neighbors. 2) Drag nodes to reposition them; drag the canvas to pan and scroll to zoom. 3) Choose node count, minimum co-occurrence and year range, then run Cloud Analysis. 4) Toggle isolated nodes separately.",
"۱) جدول منابع را برای شناخت منشأ و تعداد رکوردها ببین. ۲) کدهای زبان و خانوادهٔ اسناد را جداگانه بررسی کن. ۳) بخش شکاف‌های شناخته‌شده را برای محدودیت‌های مجموعه بخوان. ۴) گزارش JSON را برای ممیزی یا تحلیل بیشتر ذخیره کن.":"1) Review source provenance and record counts. 2) Inspect language codes and document families separately. 3) Read known coverage gaps to understand dataset limitations. 4) Save the JSON report for auditing or further analysis.",
"۱) دستهٔ دین، فرهنگ یا فلسفه را فیلتر کن. ۲) روی جزئیات رکورد اول تمرکز کن و مبنای تاریخ را بخوان. ۳) نمودارهای دسته، نوع سند، برچسب، منطقه و تراکم زمانی را با هم مقایسه کن. ۴) برای تحلیل بیرونی از خروجی CSV استفاده کن.":"1) Filter by religion, culture or philosophy. 2) Inspect record details and read the date basis. 3) Compare category, document type, label, region and temporal-density charts. 4) Use CSV export for external analysis.",
"۱) ابتدا نامزدهای استخراج‌شده را جمله‌های نیازمند بازبینی بدان. ۲) هر جمله را به منبع اصلی و بخش دقیق متن پیوند بده. ۳) سپس نوع مطالعه، روش، محدودیت‌ها و خطر سوگیری را بررسی کن. ۴) در مرحلهٔ بعد شواهد حمایت‌کننده، مخالف و خنثی را جداگانه ثبت کن.":"1) Treat extracted candidates as sentences requiring review. 2) Link each sentence to its original source and exact passage. 3) Check study type, method, limitations and bias risks. 4) Record supporting, opposing and neutral evidence separately.",
"۱) یک نام دلخواه برای اتصال وارد کن. ۲) پروتکل API را انتخاب کن: OpenAI-compatible برای سرویس‌هایی مانند OpenAI، OpenRouter، Groq، Mistral و بسیاری از سرورهای محلی؛ یا پروتکل Anthropic / Gemini. ۳) نشانی کامل endpoint، شناسهٔ مدل و کلید را وارد کن. ۴) «آزمایش اتصال» را بزن و پس از موفقیت «ذخیرهٔ مدل» را انتخاب کن. ۵) مدل ذخیره‌شده را در محیط آزمایش انتخاب و پیام پژوهشی بفرست.":"1) Name the connection. 2) Choose OpenAI-compatible, Anthropic or Gemini protocol. 3) Enter the full endpoint, model ID and key. 4) Test the connection, then save the model. 5) Select the saved model in the playground and send a research prompt.",
"نمونه‌های سازگار: OpenAI، OpenRouter، Groq، Together، Mistral، DeepSeek و endpointهای OpenAI-compatible مانند Ollama / LM Studio. نشانی را با مسیر کامل API وارد کن.":"Compatible examples include OpenAI, OpenRouter, Groq, Together, Mistral, DeepSeek and OpenAI-compatible endpoints such as Ollama or LM Studio. Enter the full API path.",
"در حال آماده‌سازی گراف…":"Preparing graph…","گراف مبتنی بر دادهٔ واقعی پروژه":"Graph based on project data","اتصال هنوز آزمایش نشده است.":"Connection has not been tested yet.","این صفحه فعلاً وضعیت صف را نشان می‌دهد؛ ادعاها اعتبارسنجی نشده‌اند و قطبیت شواهد به‌صورت خودکار تعیین نشده است.":"This page currently shows queue status only; claims are not validated and evidence polarity is not automatically determined.",
"بر پایهٔ برچسب منطقه در منبع؛ نمایش موقعیت دقیق جغرافیایی نیست.":"Based on region labels in sources; this is not precise geolocation.",
"تاریخ‌های این پنل، بازه‌ها یا رخدادهایی هستند که در دادهٔ منبع گزارش شده‌اند؛ لزوماً تاریخ پیدایش، نخستین گواه یا استمرار یک سنت را اثبات نمی‌کنند. سال صفر نیز در قرارداد تاریخ‌گذاری استفاده نمی‌شود.":"Dates in this panel are ranges or events reported by sources; they do not necessarily establish a tradition's origin, earliest attestation or continuity. The year zero is not used in this date convention.",
"تحلیل اعتبار هنوز انجام نشده":"Validity analysis has not yet been performed",
"تعداد رکورد بیشتر لزوماً به معنی کیفیت بالاتر یا پوشش جامع‌تر نیست؛ شمارش چند منبع ممکن است هم‌پوشانی داشته باشد.":"More records do not necessarily mean higher quality or more complete coverage; counts from multiple sources may overlap.",
"تعداد رکوردهای واردشده معادل حجم کل دانش بشری، جامعیت یک دوره یا کیفیت علمی محتوا نیست. متادیتا نیز مجوز بازنشر متن کامل را ایجاد نمی‌کند.":"Imported record counts are not equivalent to all human knowledge, complete coverage of a period or scientific quality. Metadata does not grant permission to republish full text.",
"گراف آخرین تحلیل ابری بارگذاری شد.":"Latest cloud graph loaded.","گراف ابری جایگزین شد":"Cloud graph replaced",
"اطلاعات اتصال فقط در حافظهٔ نشست مرورگر باقی می‌ماند؛ با بستن صفحه پاک می‌شود.":"Connection details remain only in browser session memory and are cleared when the page closes.",
"مدل‌ها تا پایان نشست مرورگر در دسترس خواهند بود.":"Models remain available until the browser session ends.",
"ذخیرهٔ اتصال‌ها روی دستگاه با AES-256-GCM و Android Keystore انجام می‌شود.":"Connections are stored on this device using AES-256-GCM and Android Keystore.",
"در این نسخهٔ Web/Windows، اطلاعات اتصال فقط در حافظهٔ نشست مرورگر باقی می‌ماند؛ با بستن صفحه پاک می‌شود.":"In this Web/Windows version, connection details remain only in browser session memory and are cleared when the page closes.",
"درخواست مدل ناموفق بود.":"Model request failed.","پردازش ناموفق بود.":"Processing failed.","خطای ارائه‌دهنده:":"Provider error:","شناسهٔ کار از سرویس دریافت نشد.":"The service did not return a job ID.","پروتکل انتخاب‌شده پشتیبانی نمی‌شود.":"The selected protocol is not supported.","درگاه در دسترس":"Gateway available","درگاه بررسی‌نشده":"Gateway not checked",
"اتصال HTTPS برقرار است. سرویس:":"HTTPS connection established. Service:","اتصال برقرار نشد:":"Connection failed:","خطا در تحلیل ابری":"Cloud analysis error","خطا در همگام‌سازی گراف":"Graph sync error","خطا:":"Error:","دریافت سهمیه ناموفق بود:":"Could not retrieve quota:","لغو حساب ناموفق بود:":"Could not revoke account:","تعویض کلید ناموفق بود:":"Could not rotate key:","ساخت حساب ناموفق بود:":"Could not create account:","دریافت گراف ناموفق:":"Could not retrieve graph:","درخواست انجام نشد:":"Request failed:","پاسخ دریافت شد:":"Response received:","در حال ساخت حساب…":"Creating account…","در حال ارسال درخواست آزمایشی…":"Sending test request…","در حال انتظار برای پاسخ مدل…":"Waiting for model response…","در حال آزمایش ارتباط با درگاه…":"Testing gateway connection…","درخواست تحلیل ابری…":"Submitting cloud analysis…","دریافت گراف ابری…":"Retrieving cloud graph…","مهلت پاسخ مدل تمام شد.":"Model response timed out.","فرم برای اتصال جدید آماده است.":"Form is ready for a new connection.","اتصال برای ویرایش بارگذاری شد. کلید فقط برای همین نشست/دستگاه قابل مشاهده است.":"Connection loaded for editing. The key is visible only in this session/device.","اتصال ذخیره شد. پیش از استفادهٔ پژوهشی، آن را با یک پرسش آزمایشی بررسی کن.":"Connection saved. Test it with a sample question before research use.","اتصال مدل حذف شد.":"Model connection removed.","اتصال مدل ذخیره شد.":"Model connection saved.","مدل برای محیط آزمایش انتخاب شد.":"Model selected for the playground.","رکورد تاریخی مطابق جست‌وجو پیدا شد.":"A matching historical record was found.","موردی در داده‌های فعلی پیدا نشد؛ محدودهٔ جست‌وجو به پیکرهٔ واردشده محدود است.":"No match in the current data; search is limited to the imported corpus.","فیلتر زبان نمایشی است؛ فیلتر کامل زبان در نسخهٔ بعدی اتصال داده می‌شود.":"This language filter is a preview; full language filtering is planned for a later version.","برای دریافت گراف ابری، کلید دسترسی را وارد کنید.":"Enter an access key to retrieve the cloud graph.","ابتدا کلید دسترسی را در تنظیمات اتصال وارد کنید.":"Enter an access key in connection settings first.","ابتدا کلید شخصی را وارد یا ایجاد کنید.":"Enter or create a personal key first.","برای تعویض کلید، کلید فعلی لازم است.":"The current key is required to rotate it.","کلید حساب وارد نشده است.":"No account key was entered.","کلید از سرویس دریافت نشد.":"The service did not return a key.","کلید کپی شد.":"Key copied.","کلید در کلیپ‌بورد کپی شد.":"Key copied to clipboard.","کلید را انتخاب و دستی کپی کنید.":"Select and copy the key manually.","وضعیت اتصال بررسی نشده است.":"Connection status has not been checked.","نشانی سرویس باید HTTPS باشد.":"The service URL must use HTTPS.","نشانی API باید HTTPS باشد؛ فقط برای مدل محلی localhost مجاز است.":"The API URL must use HTTPS; localhost is allowed only for a local model.","نشانی یا کلید واردشده معتبر نیست.":"The entered URL or key is invalid.","نام اتصال، endpoint، شناسهٔ مدل و برای سرویس ابری کلید API باید تکمیل شوند.":"Connection name, endpoint, model ID and (for cloud providers) API key are required.","خطای ارائه‌دهنده:":"Provider error:","تنظیمات فقط تا پایان نشست نگهداری می‌شوند.":"Settings are kept only until the session ends.","تنظیمات فقط در حافظهٔ این نشست نگهداری می‌شوند.":"Settings are kept only in this session's memory.","تنظیمات اتصال ثبت شد.":"Connection settings saved.","تنظیمات اتصال با DPAPI/Android Keystore ذخیره شد.":"Connection settings saved with DPAPI/Android Keystore.","حساب لغو شد و کلید آن دیگر معتبر نیست.":"Account revoked; its key is no longer valid.","حساب ساخته شد. سهمیهٔ پایه:":"Account created. Base quota:","کار در ماه. کلید فقط یک‌بار نمایش داده می‌شود؛ آن را کپی کنید و سپس «ذخیرهٔ اتصال» را بزنید.":"jobs per month. The key is shown only once; copy it, then select Save connection.","کلید قبلی باطل شد. کلید جدید فقط همین بار نمایش داده می‌شود؛ آن را ذخیره کنید.":"Previous key revoked. The new key is shown once; save it now.","این حساب و کلید دسترسی آن برای همیشه باطل می‌شود. این کار قابل بازگشت نیست. ادامه می‌دهید؟":"This account and its access key will be permanently revoked. This cannot be undone. Continue?","کلید فعلی بلافاصله باطل و کلید تازه صادر می‌شود. ادامه می‌دهید؟":"The current key will be revoked immediately and a new key issued. Continue?","درخواست ثبت شده، اما پردازش در مهلت این نشست کامل نشد.":"The job was submitted, but processing did not finish within this session's time limit.",
"داده‌ها آماده‌اند":"Data ready","دریافت داده‌ها…":"Loading data…","بارگذاری داده ناموفق بود. مسیر web/data را بررسی کنید.":"Could not load data. Check the web/data path.","فیلتر زبان نمایشی است؛ فیلتر کامل زبان در نسخهٔ بعدی اتصال داده می‌شود.":"This language filter is a preview; full language filtering is planned for a later version."
};
Object.assign(faToEn,{
"ذخیره":"Save","ذخیره با نام":"Save as","راهنما":"Help","اهدا":"Donate","زبان":"Language",
"راهنما و تنظیم API":"Help and API setup","اهدا به GKE":"Donate to GKE","پشتیبانی از پژوهش آزاد":"Support open research",
"ذخیرهٔ کلید و ورود به GKE":"Save key and enter GKE","ورود با داده‌های محلی":"Continue with local data",
"ایجاد حساب و دریافت کلید":"Create account and get key","کپی نشانی":"Copy address","خروجی":"Export",
"تصویر JPG":"JPG image","سند PDF":"PDF document","ذخیرهٔ فضای کاری روی این دستگاه":"Save workspace on this device",
"ورود به GKE":"Enter GKE","ورود با کلید ذخیره‌شده":"Verify saved key and enter GKE",
"خوش آمدید":"Welcome","دریافت دسترسی GKE API":"Get your GKE API access",
"حساب GKE خود را پیش از ورود به فضای پژوهش ایجاد کنید.":"Create your personal GKE account before entering the research workspace.",
"کلید در این دستگاه ذخیره شده است و پیش از ورود بررسی می‌شود.":"A GKE key is already stored on this device and can be verified before entering.",
"کلید شخصی GKE دارید؟":"Already have a personal GKE key?","کلید GKE را اینجا وارد کنید":"Paste your gke_ key here",
"کلید شما فقط یک بار نمایش داده می‌شود؛ پیش از ورود آن را کپی و امن نگهداری کنید.":"Copy and safely store the key. It is displayed only once.",
"آدرس دریافت‌کنندهٔ پروژه":"Project receiving address",
"شبکه و دارایی را پیش از هر انتقال بررسی کنید.":"Confirm the network and asset before any transfer.",
"درگاه GKE و کلید مدل هوش مصنوعی دو کلید متفاوت‌اند.":"The GKE gateway key is separate from an AI model-provider API key."
});
faToEn["تاریخ"]="History";
Object.assign(faToEn,{
"به GKE خوش آمدید":"Welcome to GKE",
"پیش از ورود به فضای پژوهش، حساب شخصی GKE خود را بسازید.":"Create your personal GKE account before entering the research workspace.",
"دریافت دسترسی GKE API":"Get your GKE API access",
"گزینهٔ ایجاد حساب و دریافت کلید را انتخاب کنید. GKE برای این حساب یک کلید خصوصی صادر می‌کند.":"Select Create account and get key. GKE creates a private access key for this account.",
"کلید را کپی و با امنیت نگهداری کنید. این کلید فقط یک‌بار نمایش داده می‌شود.":"Copy and safely store the key. It is displayed only once.",
"به فضای پژوهش وارد شوید. سهمیهٔ پایهٔ شما ۲۵ کار گراف ابری در ماه است.":"Continue into the workspace. Your base allowance is 25 cloud graph jobs per month.",
"مهم: کلید درگاه GKE با کلید API ارائه‌دهندگان مدل مانند OpenAI یا Gemini متفاوت است. کلیدهای ارائه‌دهنده را جداگانه در بخش مدل‌های هوش مصنوعی تنظیم کنید.":"Important: A GKE gateway key is not an OpenAI, Gemini or other model-provider API key. Provider keys are configured separately in AI Models.",
"کلید جدید GKE شما — پیش از ادامه آن را کپی کنید":"Your new GKE key — copy it before continuing",
"ذخیرهٔ کلید و ورود به GKE":"Save key and enter GKE",
"یک کلید GKE روی این دستگاه ذخیره شده است و پیش از ورود قابل بررسی است.":"A GKE key is already stored on this device and can be verified before entering.",
"کلید GKE شخصی دارید؟":"Already have a personal GKE key?",
"کلید gke_ خود را اینجا وارد کنید":"Paste your gke_ key here",
"بررسی کلید و ادامه":"Verify key and continue",
"ساخت حساب برای گشت‌وگذار با داده‌های محلی اختیاری است؛ پردازش ابری به کلید شخصی GKE نیاز دارد.":"Account creation is optional for local exploration; cloud processing requires a personal GKE key.",
"راهنما و تنظیم API":"Help and API setup",
"کلید API درگاه GKE":"GKE gateway API key",
"پنل اتصال ابری را باز کنید یا برنامه را دوباره آغاز کنید و گزینهٔ Create account and get key را انتخاب کنید.":"Open the cloud connection panel or restart the app and choose Create account and get key.",
"کلید شخصی GKE را کپی کنید. این کلید فقط یک بار نمایش داده می‌شود و قابل بازیابی نیست.":"Copy the personal GKE key. It is shown once and cannot be recovered.",
"برای مشاهدهٔ سهمیهٔ ماهانه از گزینهٔ Check quota در تنظیمات اتصال ابری استفاده کنید.":"Use Check quota in cloud settings to view your monthly allowance.",
"کلید درگاه، پردازش گراف ابری GKE را فعال می‌کند و با کلید API ارائه‌دهندهٔ هوش مصنوعی متفاوت است. برای استفاده از مدل خارجی، به بخش AI Models بروید، پروتکل و نشانی و شناسهٔ مدل را انتخاب کنید و کلید همان ارائه‌دهنده را وارد کنید.":"The gateway key enables GKE cloud graph jobs. It is separate from the API key of an AI provider. To use an external model, open AI Models, choose the provider protocol, endpoint and model ID, then enter that provider's own key.",
"فضای کاری و خروجی‌ها":"Workspace and exports",
"Save وضعیت فعلی صفحه و فیلترهای گراف را روی این دستگاه نگه می‌دارد. Save as یک فایل JSON قابل‌انتقال می‌سازد. خروجی نمودار شامل JPG، PDF و Canvas JSON است؛ نماهای شبکه و اطلس تاریخی نیز خروجی دادهٔ جداگانه دارند.":"Save stores your current view and graph filters on this device. Save as downloads a portable workspace JSON file. Export offers JPG, PDF and Canvas JSON; the network and historical views also provide their own data exports.",
"راهنمای تنظیم API":"API setup guide","مخزن پروژه":"Project repository",
"اهدا به GKE":"Donate to GKE",
"کمک‌های مالی اختیاری هستند و دسترسی ویژه، تأیید پژوهشی یا قابلیت تضمین‌شده‌ای ایجاد نمی‌کنند. برای استفاده از GKE نیازی به کمک مالی نیست.":"Donations are voluntary and do not provide privileged access, research endorsement or guaranteed features. No donation is required to use GKE.",
"نشانی دریافت‌کنندهٔ پروژه":"Project receiving address","کپی نشانی":"Copy address",
"شبکهٔ اصلی اتریوم":"Ethereum Mainnet","زنجیرهٔ هوشمند BNB":"BNB Smart Chain",
"توکن USDT شبکهٔ ERC-20":"USDT · ERC-20","توکن USDT شبکهٔ BEP-20":"USDT · BEP-20","BNB بومی":"Native BNB",
"شبکه و دارایی دقیق را در کیف پول خود انتخاب کنید. ETH را به این فهرست ارسال نکنید. ناسازگاری شبکه یا دارایی ممکن است باعث از دست رفتن دائمی وجه شود. عبارت بازیابی، کلید خصوصی یا رمز کیف پول را با کسی به اشتراک نگذارید.":"Select the exact network and asset in your wallet. Do not send ETH to this listing. Network or asset mismatches may result in permanent loss. Never share a seed phrase, private key or wallet password.",
"نشانی کپی شد. پیش از هر انتقال، شبکه و دارایی را بررسی کنید.":"Address copied. Confirm the network and asset before any transfer.",
"آماده و محلی":"Ready · local","اسناد هم‌رخداد":"Co-occurrence records","منبع پوشش‌دهنده":"Covering sources","فراوانی در پیکره":"Corpus frequency","امتیاز متوازن منبع":"Source-balanced score",
"گره‌های بی‌پیوند":"Isolated nodes","گرهٔ منتخب":"Selected node","گراف ابری":"Cloud graph","↻ گراف ابری":"↻ Cloud graph",
"گراف آخرین تحلیل ابری بارگذاری شد.":"Latest cloud graph loaded.","گراف ابری جایگزین شد":"Cloud graph replaced",
"منشأ، نوع، زبان و محدودیت هر مجموعهٔ داده را جداگانه بررسی کنید.":"Review the provenance, type, language and limitations of each dataset separately.",
"خروجی شبکه آمادهٔ دانلود شد.":"Network export is ready to download.","خروجی رکوردهای تاریخی آماده شد.":"Historical records export is ready.",
"وضعیت اتصال بررسی نشده است.":"Connection status has not been checked.",
"درگاه ابری":"Cloud gateway",
"رابطه":"Link","گره":"Node","گره‌های بی‌پیوند":"Isolated nodes",
"درگاه بررسی‌نشده":"Gateway not checked","درگاه در دسترس":"Gateway available",
"اسناد هم‌رخداد":"Co-occurrence records","منبع پوشش‌دهنده":"Covering sources",
"فراوانی در پیکره":"Corpus frequency","امتیاز متوازن منبع":"Source-balanced score",
"شناسهٔ حساب":"Account ID","سهمیهٔ ماهانه":"Monthly quota",
"صف بررسی":"Review queue","آماده و محلی":"Ready · local",
"کلید GKE شما فقط یک‌بار نمایش داده می‌شود.":"Your GKE key is displayed only once.",
"کلید شخصی GKE":"Personal GKE key",
"دورهٔ ماهانه":"Monthly period",
"زبان رابط کاربری":"Interface language",
"روش رتبه‌بندی: source-balanced prevalence: sum of each source-specific concept prevalence; raw document frequency retained separately":"Ranking method: source-balanced prevalence: sum of each source-specific concept prevalence; raw document frequency retained separately",
"تعداد گره‌ها":"Node count"
});
Object.assign(faToEn,{
"انتخاب کنید:":"Select ",
". GKE برای این حساب یک کلید دسترسی خصوصی ایجاد می‌کند.":" . GKE creates a private access key for this account.",
"مهم:":"Important:",
" کلید درگاه GKE یک کلید API مدل هوش مصنوعی نیست. این کلید برای پردازش گراف ابری GKE استفاده می‌شود. کلیدهای ارائه‌دهنده به‌صورت جداگانه در بخش ":" A GKE gateway key is not an AI model-provider API key. It is used for GKE cloud graph processing. Provider keys are configured separately in ",
"مدل‌های هوش مصنوعی":"AI Models",
"فضای کاری GKE ۱.۵.۰":"GKE Workspace 1.6.0",
"داده‌ها آماده‌اند":"Data ready",
"آماده":"Ready",
"پوشش منبعی":"Source coverage",
"مشاهدهٔ اطلس تاریخی ←":"Open historical atlas ←",
"راهنمای این صفحه":"Page guide",
"چطور گراف را بخوانم؟":"How do I read the graph?"
});
Object.assign(faToEn,{
"احتیاط تاریخی:":"Historical caution:",
"بررسی سهمیه":"Check quota",
"تحول تاریخی":"Historical evolution",
"گره‌های بی‌پیوند (":"Isolated nodes (",
"۱۰ سند مشترک":"10 shared records",
"۲۵ سند مشترک":"25 shared records",
"۵۰ سند مشترک":"50 shared records",
"امتیاز متوازن منبع و فراوانی خام دو شاخص توصیفی هستند؛ هیچ‌کدام به‌تنهایی اعتبار علمی یا تأثیر تاریخی را اندازه نمی‌گیرند.":"Source-balanced and raw-frequency scores are descriptive indicators; neither measures scientific validity or historical influence.",
"کلیدهای کاربران به‌صورت هش‌شده نگهداری می‌شوند و هر حساب سهمیهٔ جداگانه دارد. کلید را در گفت‌وگو، تصویر یا مخزن عمومی قرار ندهید. در Android ذخیره‌سازی اتصال با Android Keystore انجام می‌شود؛ نسخهٔ وب کلید را فقط در نشست جاری نگه می‌دارد. لغو حساب برگشت‌پذیر نیست.":"User keys are stored only as hashes, and each account has its own quota. Never place a key in chat, screenshots or public repositories. Android stores connection credentials using Android Keystore; the web version keeps the key only in the current session. Account revocation cannot be undone.",
"برای استفاده از پردازش ابری می‌توانید مستقیماً در GKE حساب بسازید؛ نیازی به دریافت توکن مدیر یا ثبت‌نام در سرویس دیگری نیست. حساب بدون ایمیل و رمز عبور ساخته می‌شود و فقط یک کلید محرمانه دریافت می‌کنید. کلید را امن نگه دارید؛ فقط هنگام ساخت یا تعویض کلید نمایش داده می‌شود و قابل بازیابی نیست. سهمیهٔ پایه ۲۵ کار پردازش در ماه است.":"Create a GKE account directly to use cloud processing. No operator token or third-party service account is required. Accounts are created without email or password; you receive one private key. Keep it safe: it is shown only when created or rotated and cannot be recovered. The base allowance is 25 jobs per month."
});
Object.assign(faToEn,{
"حالت دمو":"DEMO MODE",
"نمونهٔ محلی · حداکثر ۱۰۰ مفهوم و ۲۵۰ رابطه · بدون فراخوانی API":"Local sample · up to 100 concepts and 250 links · no API calls",
"نسخهٔ دمو فقط از دادهٔ نمونهٔ همراه برنامه استفاده می‌کند. جست‌وجو، پیمایش گراف و خروجی محلی فعال‌اند؛ پردازش ابری و درخواست مدل هوش مصنوعی غیرفعال است.":"The demo uses the bundled snapshot only. Local search, graph exploration and exports work; cloud processing and AI model requests stay off.",
"اتصال به GKE":"Connect GKE",
"حالت دمو · فقط دادهٔ محلی":"Demo mode · local only",
"دادهٔ محلی":"Local data",
"حالت دمو فقط دادهٔ نمونهٔ محلی را نشان می‌دهد. برای پردازش ابری به GKE متصل شوید.":"Demo mode uses local sample data only. Connect GKE to enable cloud processing.",
"همگام‌سازی گراف ابری در دمو غیرفعال است.":"Cloud graph sync is disabled in the local demo.",
"حالت دمو محلی است؛ درخواست مدل هوش مصنوعی غیرفعال است.":"Demo mode is local-only. AI model requests are disabled.",
"حالت دمو محلی است. درخواست مدل هوش مصنوعی غیرفعال است.":"Demo mode is local-only. AI model requests are disabled."
});
const enToFa = {};
Object.assign(enToFa,{
"Choose how to enter the research workspace: full cloud access with a personal GKE key, or a limited local demo with no API key.":"روش ورود به فضای پژوهش را انتخاب کنید: دسترسی ابری کامل با کلید شخصی GKE یا دمو محدود محلی بدون کلید API.",
"Full GKE access":"دسترسی کامل GKE",
"Try limited demo · no API":"اجرای دموی محدود · بدون API",
"The demo uses the bundled snapshot only: up to 100 concepts and 250 links. Local search, graph exploration and exports work; cloud processing and AI model requests stay off.":"دمو فقط از دادهٔ نمونهٔ همراه برنامه استفاده می‌کند: حداکثر ۱۰۰ مفهوم و ۲۵۰ رابطه. جست‌وجوی محلی، پیمایش گراف و خروجی گرفتن فعال است؛ پردازش ابری و درخواست مدل‌های هوش مصنوعی غیرفعال‌اند.",
"DEMO MODE":"حالت دمو",
"Local sample · up to 100 concepts and 250 links · no API calls":"نمونهٔ محلی · حداکثر ۱۰۰ مفهوم و ۲۵۰ رابطه · بدون فراخوانی API",
"Local sample · ":"نمونهٔ محلی · ",
" concepts · ":" مفهوم · ",
" links · cloud and AI calls off":" رابطه · پردازش ابری و هوش مصنوعی غیرفعال",
"Connect GKE":"اتصال به GKE",
"Demo mode · local snapshot":"حالت دمو · دادهٔ محلی",
"DEMO · local only":"دمو · فقط محلی"
});
Object.assign(enToFa,{
"Research":"پژوهش",
"1 saved":"۱ مورد ذخیره‌شده",
"Research notebook":"دفترچهٔ پژوهش",
"Import notebook":"درون‌ریزی دفترچه",
"Saved concepts and side-by-side comparison · stored on this device":"مفاهیم ذخیره‌شده و مقایسهٔ کنارهم · ذخیره‌شده روی این دستگاه",
"Concept A":"مفهوم اول",
"Concept B":"مفهوم دوم",
"total neighbours":"همسایهٔ کل",
"Saved concepts":"مفاهیم ذخیره‌شده",
"Compare two concepts":"مقایسهٔ دو مفهوم",
"same loaded graph":"در گراف بارگذاری‌شده",
"Export notebook":"خروجی دفترچه",
"Save concept":"ذخیرهٔ مفهوم",
"Save concept to research notebook":"ذخیرهٔ مفهوم در دفترچهٔ پژوهش",
"Remove from research notebook":"حذف از دفترچهٔ پژوهش",
"Saved":"ذخیره‌شده",
"In comparison":"در مقایسه",
"Compare":"مقایسه",
"Degree":"درجه",
"PageRank × 1,000":"پیج‌رنک × ۱۰۰۰",
"Clustering":"خوشه‌بندی محلی",
"Network structure":"ساختار شبکه",
"descriptive":"توصیفی",
"Graph structure only; not a measure of scientific quality, truth or historical influence.":"فقط ساختار گراف را توصیف می‌کند؛ سنجهٔ کیفیت علمی، حقیقت یا تأثیر تاریخی نیست.",
"Choose a concept":"یک مفهوم انتخاب کنید",
"Choose a second concept":"مفهوم دوم را انتخاب کنید",
"shared neighbours":"همسایهٔ مشترک",
"total neighbours":"همسایهٔ کل",
"SHARED NEIGHBOURS":"همسایه‌های مشترک",
"Private note: question, source to check, or interpretation…":"یادداشت شخصی: پرسش، منبع نیازمند بررسی یا تفسیر…",
"Note":"یادداشت",
"No saved concepts yet. Use “Save concept” in the inspector.":"هنوز مفهومی ذخیره نشده است. از گزینهٔ «ذخیرهٔ مفهوم» در پنل کناری استفاده کنید.",
"Save a concept from the inspector to start a notebook.":"برای شروع دفترچه، یک مفهوم را از پنل کناری ذخیره کنید.",
"Select two concepts to compare their corpus metrics and shared neighbours.":"دو مفهوم را برای مقایسهٔ شاخص‌های پیکره و همسایه‌های مشترک انتخاب کنید.",
"Choose two different concepts to see their comparison.":"برای دیدن مقایسه، دو مفهوم متفاوت انتخاب کنید.",
"Choose two different concepts.":"دو مفهوم متفاوت انتخاب کنید.",
"One concept is outside the currently loaded graph. Load the relevant graph or choose another concept.":"یکی از مفاهیم در گراف فعلی نیست. گراف مرتبط را بارگذاری یا مفهوم دیگری انتخاب کنید.",
"No shared neighbours in this graph snapshot.":"در این تصویر گراف همسایهٔ مشترکی وجود ندارد.",
"Concept saved to your notebook.":"مفهوم در دفترچهٔ شما ذخیره شد.",
"Concept removed from notebook.":"مفهوم از دفترچه حذف شد.",
"Concept added to comparison.":"مفهوم به مقایسه افزوده شد.",
"Concept removed from comparison.":"مفهوم از مقایسه حذف شد.",
"This concept is not present in the current graph.":"این مفهوم در گراف فعلی وجود ندارد.",
"Notebook save failed: ":"ذخیرهٔ دفترچه ناموفق بود: ",
"Research notebook exported.":"خروجی دفترچهٔ پژوهش آماده شد.",
"Notes and saved concepts remain in this browser or app installation. Export a notebook JSON file to keep a backup or move it to another device.":"یادداشت‌ها و مفاهیم ذخیره‌شده فقط در همین مرورگر یا نصب برنامه باقی می‌مانند. برای پشتیبان‌گیری یا انتقال به دستگاه دیگر، فایل JSON دفترچه را خروجی بگیرید.",
"Counts and network metrics describe this loaded snapshot only. They do not establish causality, influence or scientific validity.":"تعدادها و سنجه‌های شبکه فقط همین دادهٔ بارگذاری‌شده را توصیف می‌کنند؛ علیت، تأثیر یا اعتبار علمی را اثبات نمی‌کنند.",
"Personal research":"پژوهش شخصی",
"Personal note":"یادداشت شخصی",
"Co-occurrence records":"اسناد هم‌رخداد",
"Source coverage":"پوشش منابع",
"Corpus frequency":"فراوانی در پیکره",
"Source-balanced score":"امتیاز متوازن منبع"
});
for (const [fa,en] of Object.entries(faToEn)) if (!enToFa[en]) enToFa[en]=fa;
Object.assign(enToFa,{
"Select":"انتخاب",
"GKE creates a private access key for this account.":"GKE برای این حساب یک کلید دسترسی خصوصی ایجاد می‌کند.",
"Important:":"مهم:",
"A GKE gateway key is not an OpenAI, Gemini or other model-provider API key. Provider keys are configured separately in ":"کلید درگاه GKE با کلید API مدل‌هایی مانند OpenAI یا Gemini متفاوت است. کلیدهای ارائه‌دهنده به‌صورت جداگانه در بخش ",
"AI Models":"مدل‌های هوش مصنوعی",
"GKE gateway API key":"کلید API درگاه GKE",
"Open the cloud connection panel or restart the app and choose Create account and get key.":"پنل اتصال ابری را باز کنید یا برنامه را دوباره اجرا کنید و گزینهٔ ایجاد حساب و دریافت کلید را انتخاب کنید.",
"Copy the personal GKE key. It is shown once and cannot be recovered.":"کلید شخصی GKE را کپی کنید. این کلید فقط یک‌بار نمایش داده می‌شود و قابل بازیابی نیست.",
"Use Check quota in cloud settings to view your monthly allowance.":"برای مشاهدهٔ سهمیهٔ ماهانه از گزینهٔ بررسی سهمیه در تنظیمات ابری استفاده کنید.",
"The gateway key enables GKE cloud graph jobs. It is separate from the API key of an AI provider. To use an external model, open AI Models, choose the provider protocol, endpoint and model ID, then enter that provider's own key.":"کلید درگاه، پردازش گراف ابری GKE را فعال می‌کند و با کلید API ارائه‌دهندهٔ مدل هوش مصنوعی متفاوت است. برای استفاده از مدل خارجی، به بخش مدل‌های هوش مصنوعی بروید، پروتکل، نشانی endpoint و شناسهٔ مدل را انتخاب کنید و کلید همان ارائه‌دهنده را وارد کنید.",
"Workspace and exports":"فضای کاری و خروجی‌ها",
"Save stores your current view and graph filters on this device. Save as downloads a portable workspace JSON file. Export offers JPG, PDF and Canvas JSON; the network and historical views also provide their own data exports.":"گزینهٔ Save نمای فعلی و فیلترهای گراف را روی این دستگاه ذخیره می‌کند. Save as یک فایل JSON قابل‌انتقال از فضای کاری می‌سازد. خروجی گراف شامل JPG، PDF و Canvas JSON است؛ نماهای شبکه و اطلس تاریخی نیز خروجی دادهٔ جداگانه دارند.",
"API setup guide":"راهنمای تنظیم API",
"Project repository":"مخزن پروژه",
"Donations are voluntary and do not provide privileged access, research endorsement or guaranteed features. No donation is required to use GKE.":"کمک مالی کاملاً داوطلبانه است و دسترسی ویژه، تأیید پژوهشی یا قابلیت تضمین‌شده‌ای ایجاد نمی‌کند. برای استفاده از GKE پرداخت لازم نیست.",
"Project receiving address":"نشانی دریافت‌کنندهٔ پروژه",
"Copy address":"کپی نشانی",
"Ethereum Mainnet":"شبکهٔ اصلی اتریوم",
"BNB Smart Chain":"زنجیرهٔ هوشمند BNB",
"USDT · ERC-20":"USDT · ERC-20",
"USDT · BEP-20":"USDT · BEP-20",
"Native BNB":"BNB بومی",
"Select the exact network and asset in your wallet. Do not send ETH to this listing. Network or asset mismatches may result in permanent loss. Never share a seed phrase, private key or wallet password.":"شبکه و دارایی دقیق را در کیف پول خود انتخاب کنید. به این فهرست ETH ارسال نکنید. ناسازگاری شبکه یا دارایی ممکن است باعث از دست رفتن دائمی وجه شود. عبارت بازیابی، کلید خصوصی یا رمز کیف پول خود را به اشتراک نگذارید.",
"Address copied. Confirm the network and asset before any transfer.":"نشانی کپی شد. پیش از هر انتقال، شبکه و دارایی را بررسی کنید.",
"Save key and enter GKE":"ذخیرهٔ کلید و ورود به GKE",
"Continue with local data":"ورود با داده‌های محلی",
"Create account and get key":"ایجاد حساب و دریافت کلید",
"Already have a personal GKE key?":"آیا از قبل کلید شخصی GKE دارید؟",
"Paste your gke_ key here":"کلید gke_ خود را اینجا وارد کنید",
"Verify key and continue":"بررسی کلید و ادامه",
"Account creation is optional for local exploration; cloud processing requires a personal GKE key.":"ساخت حساب برای کاوش داده‌های محلی اختیاری است؛ پردازش ابری به کلید شخصی GKE نیاز دارد.",
"Welcome to GKE":"به GKE خوش آمدید",
"Create your personal GKE account before entering the research workspace.":"پیش از ورود به فضای پژوهش، حساب شخصی GKE خود را بسازید.",
"Get your GKE API access":"دریافت دسترسی GKE API",
"Your new GKE key — copy it before continuing":"کلید جدید GKE شما — پیش از ادامه آن را کپی کنید",
"Verify saved key and enter GKE":"بررسی کلید ذخیره‌شده و ورود به GKE",
"A GKE key is already stored on this device and can be verified before entering.":"کلید GKE روی این دستگاه ذخیره شده و پیش از ورود قابل بررسی است.",
"Save":"ذخیره",
"Save as":"ذخیره با نام",
"Help":"راهنما",
"Donate":"اهدا",
"Language":"زبان",
"Export":"خروجی",
"JPG image":"تصویر JPG",
"PDF document":"سند PDF",
"Canvas JSON":"Canvas JSON",
"History":"تاریخ",
"Ready · local":"آماده و محلی",
"Ranking method: source-balanced prevalence: sum of each source-specific concept prevalence; raw document frequency retained separately":"روش رتبه‌بندی: فراوانی متوازن منبع؛ مجموع فراوانی اختصاصی هر منبع است و فراوانی خام اسناد جداگانه حفظ شده است.",
"This node is of type «corpus_concept». Source-balanced and raw-frequency scores are descriptive indicators; neither measures scientific validity or historical influence.":"این گره از نوع «corpus_concept» است. امتیاز متوازن منبع و فراوانی خام شاخص‌های توصیفی هستند و به‌تنهایی اعتبار علمی یا تأثیر تاریخی را اندازه نمی‌گیرند."
});

const textOriginals = new WeakMap();
const attrOriginals = new WeakMap();
let currentLanguage = "en";
function translateTextNode(node) {
  let record=textOriginals.get(node);
  if (!record) record={original:node.nodeValue, output:null};
  else if (node.nodeValue!==record.output) record.original=node.nodeValue;
  const raw=record.original;
  const leading=(raw.match(/^\s*/)||[""])[0], trailing=(raw.match(/\s*$/)||[""])[0];
  const key=raw.trim();
  let translated=currentLanguage==="en"?(faToEn[key]||key):(enToFa[key]||key);
  if(currentLanguage==="en"){
    translated=translated.replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/(\d)٬(?=\d)/g,"$1,").replace(/(\d)٫(?=\d)/g,"$1.");
    const ranking=translated.match(/^روش رتبه‌بندی:\s*(.*)$/);
    if(ranking)translated="Ranking method: "+ranking[1];
    const links=translated.match(/^([0-9,]+) رابطه$/);
    if(links)translated=links[1]+" links";
    const graphCounts=translated.match(/^([0-9,]+) گره · ([0-9,]+) رابطه$/);
    if(graphCounts)translated=graphCounts[1]+" nodes · "+graphCounts[2]+" links";
    if(translated.startsWith("این گره از نوع"))translated=translated.replace("این گره از نوع","This node is of type").replace(" است.","");
  } else {
    if(translated.startsWith("Ranking method: "))translated="روش رتبه‌بندی: "+translated.slice("Ranking method: ".length);
    if(translated.startsWith("روش رتبه‌بندی: ")){const suffix=translated.slice("روش رتبه‌بندی: ".length);translated="روش رتبه‌بندی: "+(enToFa[suffix]||suffix);}
    const links=translated.match(/^([0-9,]+) links$/);if(links)translated=links[1].replace(/,/g,"٬")+" رابطه";
    const graphCounts=translated.match(/^([0-9,]+) nodes · ([0-9,]+) links$/);if(graphCounts)translated=graphCounts[1].replace(/,/g,"٬")+" گره · "+graphCounts[2].replace(/,/g,"٬")+" رابطه";
    if(translated.startsWith("This node is of type"))translated=translated.replace("This node is of type","این گره از نوع").replace("Source-balanced and raw-frequency scores are descriptive indicators, not measures of scientific validity or historical influence.","امتیازهای متوازن منبع و فراوانی خام شاخص‌هایی توصیفی هستند و اعتبار علمی یا تأثیر تاریخی را اندازه نمی‌گیرند.");
    translated=translated.replace(/[0-9]/g,d=>"۰۱۲۳۴۵۶۷۸۹"[Number(d)]).replace(/(\d),(?=\d)/g,"$1٬").replace(/(\d)\.(?=\d)/g,"$1٫");
  }
  record.output=leading+translated+trailing;
  textOriginals.set(node,record);
  if (node.nodeValue!==record.output) node.nodeValue=record.output;
}
function translateAttributes(root) {
  const nodes=[];
  if (root.nodeType===1) nodes.push(root);
  if (root.querySelectorAll) nodes.push(...root.querySelectorAll("*"));
  for (const el of nodes) for (const attr of ["placeholder","title","aria-label"]) {
    if (!el.hasAttribute(attr)) continue;
    let map=attrOriginals.get(el);
    if (!map) { map={}; attrOriginals.set(el,map); }
    const current=el.getAttribute(attr);
    if (!(attr in map)) map[attr]={original:current,output:null};
    else if (current!==map[attr].output) map[attr].original=current;
    const rec=map[attr];
    const key=rec.original.trim();
    rec.output=currentLanguage==="en"?(faToEn[key]||key):(enToFa[key]||key);
    el.setAttribute(attr,rec.output);
  }
}
function translateTree(root=document.body) {
  if (!root) return;
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  let node;
  while ((node=walker.nextNode())) translateTextNode(node);
  translateAttributes(root);
}
function setLanguage(language, persist=true) {
  currentLanguage=language==="fa"?"fa":"en";
  document.documentElement.lang=currentLanguage;
  document.documentElement.dir=currentLanguage==="fa"?"rtl":"ltr";
  translateTree();
  window.dispatchEvent(new CustomEvent("gke:language-changed",{detail:{language:currentLanguage}}));
  const selector=document.getElementById("languageSwitcher");
  if (selector && selector.value!==currentLanguage) selector.value=currentLanguage;
  if (persist) { try { localStorage.setItem("gke.ui.language",currentLanguage); } catch {} }
}
function init() {
  let preferred="en";
  try { preferred=localStorage.getItem("gke.ui.language")||"en"; } catch {}
  setLanguage(preferred,false);
  const observer=new MutationObserver(records=>{
    for (const record of records) {
      if (record.type==="characterData") translateTextNode(record.target);
      for (const node of record.addedNodes||[]) if (node.nodeType===3) translateTextNode(node); else if (node.nodeType===1) translateTree(node);
    }
  });
  observer.observe(document.body,{subtree:true,childList:true,characterData:true});
}
Object.assign(faToEn,{
"چیدمان پیش‌فرض":"Layout preset","انتخاب چیدمان گراف":"Select graph layout","نیرویی / خودکار":"Force-directed","شعاعی":"Radial","دایره‌ای":"Circular","شبکه‌ای":"Grid","سلسله‌مراتبی":"Hierarchical","حلقه‌ای":"Concentric","چیدمان دستی":"Manual layout","ذخیرهٔ فضای کار":"Save workspace","بازنشانی چیدمان":"Reset layout","مرکزی":"Hub","میان‌پیوند":"Connector","پیرامونی":"Peripheral","بی‌پیوند":"Isolated","منتخب":"Selected","شرح مبتنی بر شواهد پیکره پس از انتخاب گره نمایش داده می‌شود.":"Evidence-based node notes appear here after you select a node.","گره‌ها را بکشید و جابه‌جا کنید؛ تغییرات روی همین دستگاه ذخیره می‌شود.":"Drag nodes to edit the workspace; changes are stored on this device."
});
Object.assign(faToEn,{
"تحلیل گره و تصویر کلی موضوع":"Node analysis and overall topic view",
"با انتخاب هر گره، تحلیل آن در کنار نمای کلی شبکه به‌روزرسانی می‌شود.":"Selecting a node updates its analysis alongside the overall network view.",
"بر پایهٔ دادهٔ فعلی":"Based on current data",
"تحلیل گرهٔ انتخاب‌شده":"Selected node analysis",
"کلیت موضوع / شبکه":"Overall topic / network",
"هاب ساختاری":"Structural hub",
"◎ تعیین گرهٔ منتخب به‌عنوان مرکز":"◎ Set selected node as centre",
"تمرکز روی همسایگی: خاموش":"Focus neighbourhood: off",
"تمرکز روی همسایگی: روشن":"Focus neighbourhood: on",
"مرکز مشخص نشده است":"No central concept set"
});
Object.assign(faToEn,{
"از سال انتشار":"From publication year","تا سال انتشار":"To publication year","فیلتر فهرست رکوردها بر اساس دسته":"Filter records by category","تفسیر ثبت‌شده برای همین رکورد (مستقل از فیلتر دسته)":"Interpretation stored for this record (independent of category filter)","بازهٔ سال انتشار فقط هنگام ساخت گراف تازه از طریق درگاه ابری اعمال می‌شود. نسخهٔ محلی/دمو فاقد تاریخ انتشارِ جداگانه برای هر یال است و با تغییر این دو فیلد فیلتر نمی‌شود.":"The publication-year range is applied only when a new graph is built through the cloud gateway. The local/demo snapshot has no per-edge publication-year data and is not filtered by changing these fields.","زبان در نمایهٔ فراداده":"Language in metadata index","همهٔ زبان‌ها":"All languages","no count":"no count","کارگاه ارزیابی شواهد":"Evidence review workspace","روش بررسی هر نامزد":"How to review each candidate","فهرست نامزدها":"Candidate list","جزئیات و ارزیابی بازبین":"Details and reviewer assessment"
});
Object.assign(enToFa,{
"From publication year":"از سال انتشار","To publication year":"تا سال انتشار","Filter records by category":"فیلتر فهرست رکوردها بر اساس دسته","Interpretation stored for this record (independent of category filter)":"تفسیر ثبت‌شده برای همین رکورد (مستقل از فیلتر دسته)","The publication-year range is applied only when a new graph is built through the cloud gateway. The local/demo snapshot has no per-edge publication-year data and is not filtered by changing these fields.":"بازهٔ سال انتشار فقط هنگام ساخت گراف تازه از طریق درگاه ابری اعمال می‌شود. نسخهٔ محلی/دمو فاقد تاریخ انتشارِ جداگانه برای هر یال است و با تغییر این دو فیلد فیلتر نمی‌شود.","Language in metadata index":"زبان در نمایهٔ فراداده","All languages":"همهٔ زبان‌ها","no count":"بدون شمارش در خلاصهٔ فعلی","Evidence review workspace":"کارگاه ارزیابی شواهد","How to review each candidate":"روش بررسی هر نامزد","Candidate list":"فهرست نامزدها","Details and reviewer assessment":"جزئیات و ارزیابی بازبین"
});
Object.assign(faToEn,{
"RECORD INSPECTOR":"Record inspector","CATEGORY RELATIONS":"Category relations","DOCUMENT FAMILIES":"Document families","TAXONOMY":"Taxonomy","REGIONAL COVERAGE":"Regional coverage","TIME DISTRIBUTION":"Time distribution","DATA PROVENANCE ENABLED":"Data provenance enabled","Open research notebook":"Open research notebook","PERSONAL RESEARCH":"Personal research","Source year":"Source year","Document type":"Document type","Candidate type (heuristic)":"Candidate type (heuristic)","Exact extracted sentence":"Exact extracted sentence","Document ID:":"Document ID:","Source location:":"Source location:","Extraction rule:":"Extraction rule:","Record human assessment":"Record human assessment","Evidence relation after source review":"Evidence relation after source review","Risk-of-bias assessment":"Risk-of-bias assessment","Review status":"Review status","Reviewer notes":"Reviewer notes","Save review":"Save review","Clear local review":"Clear local review","Saved locally in this browser · ":"Saved locally in this browser · ","not saved yet":"not saved yet"
});
Object.assign(enToFa,{
"RECORD INSPECTOR":"بازبین رکورد","CATEGORY RELATIONS":"ترکیب دسته‌ها","DOCUMENT FAMILIES":"خانوادهٔ اسناد","TAXONOMY":"رده‌بندی موضوعی","REGIONAL COVERAGE":"پوشش منطقه‌ای","TIME DISTRIBUTION":"توزیع زمانی","DATA PROVENANCE ENABLED":"ردیابی منشأ داده فعال","Open research notebook":"دفترچهٔ پژوهش","PERSONAL RESEARCH":"پژوهش شخصی","Source year":"سال منبع","Document type":"نوع سند","Candidate type (heuristic)":"نوع نامزد (ابتدایی)","Exact extracted sentence":"متن دقیق استخراج‌شده","Document ID:":"شناسهٔ سند:","Source location:":"موقعیت منبع:","Extraction rule:":"قاعدهٔ استخراج:","Record human assessment":"ثبت ارزیابی انسانی","Evidence relation after source review":"نسبت شواهد پس از مطالعهٔ منبع","Risk-of-bias assessment":"ارزیابی خطر سوگیری","Review status":"وضعیت بازبینی","Reviewer notes":"یادداشت بازبین","Save review":"ذخیرهٔ ارزیابی","Clear local review":"پاک‌کردن ارزیابی محلی","Saved locally in this browser · ":"ذخیرهٔ محلی در مرورگر · ","not saved yet":"هنوز ذخیره نشده"
});
Object.assign(enToFa,{
"Focus neighbourhood: off":"تمرکز روی همسایگی: خاموش","Focus neighbourhood: on":"تمرکز روی همسایگی: روشن","No central concept set":"مرکز مشخص نشده است","Central concept":"مفهوم محوری","INSPECTOR":"بازرس","EVIDENCE-BASED INTERPRETATION":"تفسیر مبتنی بر شواهد","Metadata concepts co-occur in the same corpus record. This does not mean that one concept proves, causes, entails, or historically influences another.":"مفاهیم فراداده در یک رکورد پیکره هم‌وقوع هستند. این هم‌وقوعی به معنای اثبات، ایجاد، استلزام یا تأثیر تاریخی یک مفهوم بر مفهوم دیگر نیست.","source-balanced prevalence: sum of each source-specific concept prevalence; raw document frequency retained separately":"فراوانی متوازن منبع: مجموع فراوانی اختصاصی هر مفهوم در هر منبع؛ فراوانی خام اسناد جداگانه حفظ می‌شود.","Scope: the currently loaded graph and active filters.":"دامنه: گراف بارگذاری‌شده و فیلترهای فعال.","Network role":"نقش در شبکه","Visible direct links":"پیوند مستقیم قابل مشاهده","Records":"رکورد","Sources":"منابع","Balanced score":"امتیاز متوازن","Strongest co-occurrences":"قوی‌ترین هم‌وقوعی‌ها","Overall topic / network":"کلیت موضوع / شبکه","Strongest co-occurrence pair":"قوی‌ترین زوج هم‌وقوعی","Average source coverage / node":"میانگین پوشش منبعی هر گره","Network density":"تراکم شبکه","Graph snapshot":"نسخهٔ دادهٔ گراف","Structural hub":"هاب ساختاری","Connector":"میان‌پیوند","Peripheral":"پیرامونی","Isolated":"بی‌پیوند","Selected":"منتخب","Degree":"درجه","PageRank × 1,000":"پیج‌رنک × ۱۰۰۰","Clustering":"خوشه‌بندی محلی","Graph structure only; not a measure of scientific quality, truth or historical influence.":"فقط ساختار گراف را توصیف می‌کند؛ سنجهٔ کیفیت علمی، حقیقت یا تأثیر تاریخی نیست.","Source coverage":"پوشش منبعی","Data interpretation":"تفسیر داده","Open historical atlas ←":"مشاهدهٔ اطلس تاریخی ←"
});
window.GKE_I18N={setLanguage,getLanguage:()=>currentLanguage,init,translateTree};
if (document.readyState==="loading") document.addEventListener("DOMContentLoaded",init,{once:true});
else init();
})();