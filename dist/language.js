// Translate interface text only. Item identifiers, input values and stored records stay in their original language.
(() => {
  const key='gigroup.language';
  const ar=new Map();
  const vocabulary=`
Choose your workspace|اختر مساحة العمل
Store & inventory|المستودع والمخزون
Workshop & vehicles|الورشة والمركبات
Switch to CMMS|الانتقال إلى صيانة المركبات
Switch to CRM|الانتقال إلى المستودع
Workshop Engineer — CMMS only|مهندس الورشة — نظام الصيانة فقط
Workshop Engineer|مهندس الورشة
GIGROUP WORKSHOP|ورشة المجموعة
Workshop CMMS|إدارة صيانة المركبات
Vehicles, inspections, maintenance and costs|المركبات والفحوصات والصيانة والتكاليف
WhatsApp|واتساب
Open WhatsApp|فتح واتساب
Use a mobile number with country code, e.g. +9665XXXXXXXX.|أدخل رقم الجوال مع رمز الدولة مثل ‎+9665XXXXXXXX
Email alert|تنبيه بالبريد
Low stock email|بريد المخزون المنخفض
Recipient email|البريد الإلكتروني للمستلم
Discard draft|حذف المسودة
Preview email|معاينة البريد
Email preview|معاينة البريد
Update Low Stock Levels|تحديث حدود المخزون المنخفض
Apply levels|تطبيق الحدود
Current level|الحد الحالي
New level|الحد الجديد
Select separate item code and low stock level columns.|حدد عمودين منفصلين لرمز الصنف وحد المخزون المنخفض.
Use Item No. and Low stock level. Blank levels are skipped. Zero turns the alarm off. Only minimum levels change.|استخدم رقم الصنف وحد المخزون المنخفض. يتم تجاهل الخانات الفارغة. الصفر يوقف التنبيه. تتغير الحدود الدنيا فقط.
Update Missing Prices & Locations Only|تحديث الأسعار والمواقع الناقصة فقط
Apply missing values|تطبيق القيم الناقصة
Unit cost (SAR)|تكلفة الوحدة (ريال)
New price (SAR)|السعر الجديد (ريال)
New location|الموقع الجديد
Item code *|رمز الصنف *
Inventory changed. Review the refreshed preview.|تغير المخزون. راجع المعاينة المحدثة.
Select separate columns for item code and price or location.|حدد أعمدة منفصلة لرمز الصنف والسعر أو الموقع.
Match existing item codes only. Blank and zero prices are skipped. Existing values and quantities stay unchanged. A dash means no change.|تتم مطابقة رموز الأصناف الموجودة فقط. تُتجاهل الأسعار الفارغة والصفرية. تبقى القيم والكميات الحالية كما هي. تعني الشرطة عدم التغيير.
General Department (Read only)|القسم العام (للقراءة فقط)
General Department has read-only access.|صلاحية القسم العام للقراءة فقط.
Mark all purchased|تأكيد شراء جميع الأصناف
Partially purchased|تم الشراء جزئيًا
Mark purchased|تأكيد إتمام الشراء
Purchased|تم الشراء
Link existing Stock Out|ربط حركة صرف سابقة
Select existing Stock Out|اختر حركة صرف سابقة
Confirm link|تأكيد الربط
Stock Out linked to purchase request.|تم ربط حركة الصرف بطلب الشراء.
No matching unlinked Stock Out.|لا توجد حركة صرف مطابقة غير مرتبطة.
Opening balance|الرصيد الافتتاحي
Resulting physical stock|الرصيد الفعلي بعد التعديل
Stock changed. Reopen the item before changing its opening balance.|تغير المخزون. أعد فتح الصنف قبل تعديل رصيده الافتتاحي.
Opening balance would leave negative physical stock.|سيؤدي الرصيد الافتتاحي إلى رصيد فعلي سالب.
Store issue requests|طلبات الصرف من المخزن
Send to Store Keeper|إرسال إلى أمين المخزن
Send to Purchaser|إرسال إلى المشتري
Issue from Store|صرف من المخزن
Issued by Store|المصروف من المخزن
Remaining|المتبقي
Requested|المطلوب
Awaiting store issue|بانتظار صرف المخزن
Sent to purchaser|أرسل إلى المشتري
Fulfilled from Store|تم الصرف بالكامل من المخزن
No purchase requests waiting for store issue.|لا توجد طلبات بانتظار الصرف من المخزن.
Correct posting details|تصحيح بيانات الترحيل
Reason for correction|سبب التصحيح
Save correction|حفظ التصحيح
SAP posting details corrected.|تم تصحيح بيانات الترحيل.
Machine category|فئة الماكينة
Search by category…|ابحث حسب الفئة…
Search by category|البحث حسب الفئة
Arabic description (optional)|الوصف العربي (اختياري)
Quantities shown are issued under this SAP document only.|تشمل الكميات المعروضة المواد المصروفة بموجب مستند SAP هذا فقط.
Download a copy of company records. Replacement restore is disabled to preserve shared history.|نزّل نسخة من سجلات الشركة. الاستبدال الكامل معطّل للحفاظ على السجل المشترك.
Replacing company records is disabled. Import Inventory or Stock In/Out to add records safely.|استبدال سجلات الشركة معطّل. استورد بيانات المخزون أو حركات الوارد والصرف لإضافة السجلات.
Start the camera or choose a QR image. Camera permission is required only for live scanning.|شغّل الكاميرا أو اختر صورة QR. يتطلب المسح المباشر فقط إذن الكاميرا.
Item unavailable. Reopen the label sheet.|الصنف غير متاح. أعد فتح ورقة الملصقات.
Dashboard|لوحة المعلومات
Inventory|المخزون
Purchase Requests|طلبات الشراء
Purchase Request|طلب شراء
Stock In|وارد المخزون
Stock Out|صرف المخزون
Low Stock|المخزون المنخفض
Reports|التقارير
Team|الفريق
Sign in|تسجيل الدخول
Sign out|تسجيل الخروج
Email|البريد الإلكتروني
Password|كلمة المرور
Name|الاسم
Ask the administrator to manage employee accounts.|تواصل مع مسؤول النظام لإدارة حسابات الموظفين.
Password (at least 8 characters)|كلمة المرور (٨ أحرف على الأقل)
Purchaser — view and print approved requests|مسؤول المشتريات — عرض طلبات الشراء المعتمدة وطباعتها
Purchaser|مسؤول المشتريات
View and print approved purchase requests.|عرض طلبات الشراء المعتمدة وطباعتها.
Applicant — submit and track own purchase requests|مقدم طلب — إنشاء طلبات الشراء الخاصة به ومتابعتها
Storekeeper — new movements, view stock|أمين المستودع — تسجيل الحركات وعرض الأرصدة
Manager — inventory, edit, SAP completion|مدير — إدارة المخزون والتعديل وتأكيد ترحيل SAP
Open the private owner setup link provided by your administrator.|افتح رابط إعداد حساب المالك الذي زودك به مسؤول النظام.
Owner setup required|يلزم إعداد حساب المالك
Transfer your existing records|نقل سجلاتك الحالية
Transfer to company database|نقل إلى قاعدة بيانات الشركة
Start with empty company records|البدء بسجل شركة فارغ
Retry|إعادة المحاولة
Stock status|حالة المخزون
Applicant Name filter|تصفية حسب مقدم الطلب
Status filter|تصفية حسب الحالة
Entry status filter|تصفية حسب حالة الحركة
Warehouse Administrator|مسؤول المستودع
Planned access model|الصلاحيات المخططة
GIGROUP workspace|مساحة عمل المجموعة
Original zero-quantity import time (your browser local time)|وقت الاستيراد الأصلي للأرصدة الصفرية (بالتوقيت المحلي للمتصفح)
Upload the full SAP list as Excel (.xlsx / .xls) or CSV. Items match by item number. Existing physical QTY and Stock In/Out history are always preserved. The inventory format is: #, Item No., Item Description, QTY, UoM. Items missing from the file are kept.|ارفع قائمة SAP بصيغة Excel أو CSV. تتم المطابقة برقم الصنف مع حفظ الرصيد الفعلي وسجل الحركات. يشمل الملف الرقم التسلسلي ورقم الصنف ووصفه والكمية ووحدة القياس. تُحفظ الأصناف غير الموجودة في الملف.
Use the time of the FIRST import that created zero balances. The latest import time is suggested when available; correct it if you imported the list again. Only movements recorded after this time are added/subtracted. Existing balances must reconcile before correction is allowed.|اختر وقت أول استيراد أنشأ الأرصدة الصفرية. عدّل الوقت المقترح إذا أعدت الاستيراد لاحقاً. يحتسب النظام الحركات المسجلة بعد هذا الوقت ويشترط مطابقة الأرصدة قبل التصحيح.
Choose an Excel (.xlsx / .xls) or CSV list. Items must already exist in Inventory. Dates can be Excel dates, YYYY-MM-DD, DD/MM/YYYY or DD-MM-YY (day-month-year). Decimal quantities such as 0.0125 are supported. Every row is a separate movement, even when the same item, date and quantity repeat. Uploading the same file again adds all its rows again. Existing movements are not edited.|اختر ملف Excel أو CSV لأصناف موجودة في المخزون. يمكن استخدام تواريخ Excel أو YYYY-MM-DD أو DD/MM/YYYY أو DD-MM-YY، وكميات عشرية مثل 0.0125. يُسجل كل صف حركة مستقلة. إعادة رفع الملف تضيف كل صفوفه مرة أخرى وتبقى الحركات السابقة محفوظة.
A full backup contains inventory, physical quantities, Stock In/Out history and import/correction records. Keep this file private.|تشمل النسخة الاحتياطية المخزون والأرصدة الفعلية وحركات الوارد والصرف وسجلات الاستيراد والتصحيح. احفظ الملف في مكان خاص.
Upload only items successfully issued in SAP. This updates existing Stock Out SAP status only. It never creates a new Stock Out entry or changes physical stock. Match by Item No., Department and UOM; confirm which entry received each issued quantity.|ارفع الأصناف التي تم صرفها في SAP لتحديث حالة الترحيل للحركات الحالية. طابق رقم الصنف والقسم ووحدة القياس وأكّد الحركة الخاصة بكل كمية مصروفة.
For a future, separate Goods Issue with identical rows, enter its distinct SAP document number. Without a document number, an identical completion list is treated as the same batch.|إذا كانت عملية الصرف منفصلة والصفوف متطابقة، أدخل رقم مستند SAP المميز لها. عند غياب الرقم تُعامل القائمة المطابقة على أنها الدفعة نفسها.
Opening unit cost (SAR per unit, unpriced items only)|تكلفة الوحدة الافتتاحية بالريال (للأصناف غير المسعرة فقط)
QTY (opening stock for new items)|الكمية (رصيد افتتاحي للأصناف الجديدة)
Location (optional)|الموقع (اختياري)
Your name|اسمك
Create owner account|إنشاء حساب المالك
Use your company account on any device.|استخدم حساب الشركة على أي جهاز.
Connecting to company database…|جارٍ الاتصال بقاعدة بيانات الشركة…
Reload company data|إعادة تحميل بيانات الشركة
Shared company data · Connected|بيانات الشركة المشتركة · متصل
Saved · Shared company data|تم الحفظ · بيانات الشركة المشتركة
Updated from company database|تم تحديث البيانات من قاعدة بيانات الشركة
Saving…|جارٍ الحفظ…
Workspace /|مساحة العمل /
GIGROUP STORE DESK|إدارة المستودع
GIGROUP workspace|مساحة عمل المجموعة
Single company · Shared workspace|شركة واحدة · مساحة عمل مشتركة
↓ Install App|↓ تثبيت التطبيق
Tools|أدوات
Backup / Restore|النسخ الاحتياطي والاستعادة
Correct Opening Stock|تصحيح الرصيد الافتتاحي
Print / PDF|طباعة / PDF
↓ Export CSV|تصدير CSV
＋ New entry|＋ حركة جديدة
Inventory overview|نظرة عامة على المخزون
Manage GIGROUP stock, movements and store records.|إدارة المخزون وحركات المواد وسجلات المستودع.
Inventory items|أصناف المخزون
Across all store locations|في جميع مواقع المستودع
Stock in entries|حركات الوارد
Recorded receipts|عمليات الاستلام المسجلة
Stock out entries|حركات الصرف
Recorded issues|عمليات الصرف المسجلة
SAP pending|بانتظار الترحيل إلى SAP
Awaiting Goods Issue|بانتظار ترحيل صرف المواد
Stock movement entries|حركات المخزون
Last 7 days|آخر ٧ أيام
SAP Goods Issue|صرف المواد في SAP
Inventory master|دليل الأصناف
↑ Import Inventory|استيراد المخزون
↑ Import Stock In|استيراد الوارد
↑ Import Stock Out|استيراد الصرف
✓ Import SAP Completion|استيراد تأكيد الترحيل من SAP
Export SAP Pending|تصدير الحركات المعلقة في SAP
+ Add New Item|＋ إضافة صنف جديد
Print QR labels|طباعة ملصقات QR
All stock levels|جميع مستويات المخزون
Low stock only|المخزون المنخفض فقط
All applicants|جميع مقدمي الطلبات
All statuses|جميع الحالات
Active entries|الحركات النشطة
All entries|جميع الحركات
Cancelled entries|الحركات الملغاة
Search item, code or location…|ابحث بالصنف أو الرمز أو الموقع…
Items requiring replenishment|أصناف تحتاج إلى إعادة التوريد
Stock In register|سجل الوارد
Stock Out register|سجل الصرف
Movement register|سجل الحركات
Item stock record|سجل حركة الصنف
Item No.|رقم الصنف
Item number|رقم الصنف
Item|الصنف
Item Description|وصف الصنف
Item description|وصف الصنف
Description|الوصف
QTY|الكمية
Quantity|الكمية
Unit of measure|وحدة القياس
UOM|وحدة القياس
UoM|وحدة القياس
Unit|الوحدة
Physical stock|الرصيد الفعلي
Location|الموقع
Average unit cost|متوسط تكلفة الوحدة
Stock value|قيمة المخزون
Movement value|قيمة الحركة
Unit cost (SAR)|تكلفة الوحدة (ريال)
Price missing|السعر غير متوفر
Last receipt price|سعر آخر استلام
Current physical stock|الرصيد الفعلي الحالي
All-time physical Stock In|إجمالي الوارد الفعلي
All-time physical Stock Out|إجمالي الصرف الفعلي
History-only entries|حركات تاريخية فقط
Set opening unit cost|تحديد تكلفة الوحدة الافتتاحية
Add photo|إضافة صورة
Replace photo|استبدال الصورة
Edit|تعديل
Edit item details|تعديل بيانات الصنف
Forgot password?|نسيت كلمة المرور؟
Request password reset|طلب إعادة تعيين كلمة المرور
Back to sign in|العودة إلى تسجيل الدخول
Password reset requested|طلب إعادة تعيين كلمة المرور
Enter your work email to request a password reset from your administrator.|أدخل بريد العمل لطلب إعادة تعيين كلمة المرور من المسؤول.
If your employee account is active, your administrator will see your request. Contact them for your new password.|إذا كان حساب الموظف نشطًا، فسيظهر طلبك للمسؤول. تواصل معه للحصول على كلمة المرور الجديدة.
Change password|تغيير كلمة المرور
Current password|كلمة المرور الحالية
Current password is incorrect.|كلمة المرور الحالية غير صحيحة.
Use at least 8 characters. Other devices will be signed out.|استخدم ٨ أحرف على الأقل. سيتم تسجيل الخروج من الأجهزة الأخرى.
Choose a different new password.|اختر كلمة مرور جديدة مختلفة عن الحالية.
Password changed.|تم تغيير كلمة المرور.
Password change failed. Please try again.|تعذر تغيير كلمة المرور. حاول مرة أخرى.
Reset password|إعادة تعيين كلمة المرور
New password|كلمة المرور الجديدة
Confirm new password|تأكيد كلمة المرور الجديدة
Passwords do not match.|كلمتا المرور غير متطابقتين.
Employee password reset.|تمت إعادة تعيين كلمة مرور الموظف.
Combined Purchase Requests|طلبات الشراء المجمعة
View selected|عرض المحدد
Print selected|طباعة المحدد
Select all|تحديد الكل
View|عرض
Minimize|تصغير
Resume QR labels|استئناف ملصقات QR
Device entries|حركات الجهاز
New Stock Out|صرف جديد
Return to CRM|العودة إلى النظام
Retry sync|إعادة محاولة المزامنة
Saved on device · Sync pending|تم الحفظ على الجهاز · بانتظار المزامنة
Edit role|تعديل الدور
Employee role updated.|تم تحديث دور الموظف.
Save changes|حفظ التغييرات
Cancel|إلغاء
Close|إغلاق
History|السجل
Actions|الإجراءات
Movement|الحركة
Entry state|حالة الحركة
From date|من تاريخ
To date|إلى تاريخ
Clear filters|مسح عوامل التصفية
Export item record|تصدير سجل الصنف
No matching records.|لا توجد سجلات مطابقة.
No purchase requests yet.|لا توجد طلبات شراء حتى الآن.
Add inventory item|إضافة صنف للمخزون
Item photo (optional)|صورة الصنف (اختياري)
Opening unit cost (SAR)|تكلفة الوحدة الافتتاحية (ريال)
Opening quantity|الكمية الافتتاحية
Low stock level|حد المخزون المنخفض
Low stock level (0 = off)|حد المخزون المنخفض (0 لإيقاف التنبيه)
Save item|حفظ الصنف
Print QR label after saving|طباعة ملصق QR بعد الحفظ
Stock In Form|نموذج استلام مواد
Stock Out Form|نموذج صرف مواد
Edit Stock In|تعديل حركة وارد
Edit Stock Out|تعديل حركة صرف
Record incoming material and update available stock.|سجّل المواد الواردة لتحديث الرصيد المتاح.
Record material issued to a department or production line.|سجّل المواد المصروفة إلى قسم أو خط إنتاج.
Date|التاريخ
Available stock|الرصيد المتاح
Invoice unit price (SAR)|سعر الوحدة في الفاتورة (ريال)
Issue unit cost (SAR)|تكلفة الوحدة عند الصرف (ريال)
Department description|اسم القسم
Department ID|رمز القسم
Production line|خط الإنتاج
Receiver name|اسم المستلم
Applicant name|اسم مقدم الطلب
Status|الحالة
Notes|ملاحظات
Mark Complete|تحديد كمكتمل
Save entry|حفظ الحركة
SAVE STOCK IN|حفظ الوارد
SAVE STOCK OUT|حفظ الصرف
Pending|قيد الانتظار
Partial|جزئي
Complete|مكتمل
Completed|مكتمل
Approved|معتمد
Rejected|مرفوض
Received|تم الاستلام
Issued|تم الصرف
Partially issued|تم الصرف جزئياً
Not issued|لم يتم الصرف
Cancelled|ملغى
Select department first|اختر القسم أولاً
Select department|اختر القسم
Enter remaining code|أدخل بقية الرمز
Selected automatically|يُحدّد تلقائياً
Select or enter status|اختر الحالة أو أدخلها
Add a reference or additional details…|أضف مرجعاً أو تفاصيل إضافية…
R-SP2 is automatic. Type only the remaining code, choose a suggestion, or scan QR.|تُضاف البادئة R-SP2 تلقائياً. أدخل بقية الرمز أو اختر من القائمة أو امسح رمز QR.
▣ Scan QR|مسح رمز QR
Scan item QR code|مسح رمز الصنف
Start camera|تشغيل الكاميرا
Choose QR image|اختيار صورة QR
Use item|استخدام الصنف
Close scanner|إغلاق الماسح
Request materials and review purchase approvals.|طلب المواد ومراجعة اعتمادات الشراء.
Request register|سجل الطلبات
Refresh|تحديث
New request|طلب جديد
New purchase request|طلب شراء جديد
Item details|تفاصيل الصنف
Item code or description|رمز الصنف أو وصفه
Item code|رمز الصنف
＋ Add item|＋ إضافة صنف
Reason for purchase (optional)|سبب الشراء (اختياري)
Reason for purchase|سبب الشراء
Submit request|إرسال الطلب
Edit item|تعديل الصنف
Remove|إزالة
Cancel edit|إلغاء التعديل
Reason|السبب
Approve|اعتماد
Reject|رفض
Delete|حذف
Delete request|حذف الطلب
request|الطلب
Print|طباعة
/ Save PDF|/ حفظ PDF
Print / Save PDF|طباعة / حفظ PDF
Type to search (optional)|اكتب للبحث (اختياري)
A4 portrait · 5 labels across · Print at 100%|ورق A4 عمودي · ٥ ملصقات في الصف · حجم الطباعة ١٠٠٪
Add to sheet|إضافة إلى الورقة
Copies|عدد النسخ
Issue cost by department and production line|تكلفة الصرف حسب القسم وخط الإنتاج
Team & permissions|الفريق والصلاحيات
Your store team|فريق المستودع
One company. Clear responsibilities. Controlled access.|شركة واحدة وصلاحيات محددة لكل دور.
Administrator|مسؤول النظام
Manager|مدير
Storekeeper|أمين المستودع
Applicant|مقدم الطلب
Department|القسم
Dept ID|رمز القسم
Dept Desc|اسم القسم
Prod Line|خط الإنتاج
Receiver Name|اسم المستلم
Applicant Name|اسم مقدم الطلب
Sr #|م
Sr.|م
SAP Status|حالة SAP
Record type|نوع السجل
Entry ID|رمز الحركة
Active|نشط
All movements|جميع الحركات
From|من
To|إلى
Import Inventory from SAP|استيراد المخزون من SAP
Inventory file (maximum 10 MB)|ملف المخزون (بحد أقصى ١٠ ميغابايت)
Worksheet|ورقة العمل
Import inventory|استيراد المخزون
Import Stock In|استيراد الوارد
Import Stock Out|استيراد الصرف
Stock movement file (maximum 10 MB)|ملف حركات المخزون (بحد أقصى ١٠ ميغابايت)
Select a file to preview it before importing.|اختر ملفاً لمعاينته قبل الاستيراد.
Select a file to preview movements.|اختر ملفاً لمعاينة الحركات.
Download full backup|تنزيل نسخة احتياطية كاملة
Restore backup|استعادة النسخة الاحتياطية
Cancel entry|إلغاء الحركة
Reason for cancellation|سبب الإلغاء
Keep entry|الاحتفاظ بالحركة
Confirm cancellation|تأكيد الإلغاء
Entry history|سجل تعديلات الحركة
SAP GI Report / Print|تقرير صرف المواد من SAP / طباعة
Manage Departments|إدارة الأقسام
Import SAP Goods Issue completion|استيراد تأكيد صرف المواد من SAP
Confirm SAP completion|تأكيد الترحيل من SAP
Install GIGROUP App|تثبيت تطبيق المجموعة
Employee accounts|حسابات الموظفين
Add employee|إضافة موظف
Role|الدور
Full access|صلاحيات كاملة
Limited access|صلاحيات محدودة
GIGROUP · Inventory control|المجموعة · إدارة المخزون
Company database|قاعدة بيانات الشركة
READ ONLY|للقراءة فقط
Live company records · Viewing only|سجلات الشركة المباشرة · عرض فقط
Refresh data|تحديث البيانات
Previous|السابق
Next|التالي
Dark mode|الوضع الداكن
Open navigation|فتح القائمة
Close navigation|إغلاق القائمة
Search records|البحث في السجلات
Request number|رقم الطلب
Request date|تاريخ الطلب
Reviewed by|راجعه
Your name|اسمك
Company access|صلاحيات الشركة
＋ Add employee|＋ إضافة موظف
Create account|إنشاء حساب
Disable access|تعطيل الوصول
Enable access|تفعيل الوصول
SAP Goods Issue report|تقرير صرف المواد في SAP
Applicant cards|بطاقات مقدمي الطلبات
Entry list|قائمة الحركات
View entries →|عرض الحركات ←
＋ Add department|＋ إضافة قسم
Save department|حفظ القسم
Edit department / lines|تعديل القسم وخطوط الإنتاج
Apply imported Stock Out to inventory|خصم حركات الصرف المستوردة من المخزون
Deduct from physical inventory once|خصم الكميات من الرصيد الفعلي مرة واحدة
Loading requests…|جارٍ تحميل الطلبات…
Entry saved to company database|تم حفظ الحركة في قاعدة بيانات الشركة
Item details saved.|تم حفظ بيانات الصنف.
Item photo saved.|تم حفظ صورة الصنف.
Opening unit cost saved.|تم حفظ تكلفة الوحدة الافتتاحية.
Not specified|غير محدد
Issue date|تاريخ الصرف
Entry updated; stock adjusted.|تم تحديث الحركة وتعديل الرصيد.
No stock movements match these filters.|لا توجد حركات مخزون تطابق عوامل التصفية.
Choose a matching production line.|اختر خط إنتاج مطابقاً.
No matching production line.|لا يوجد خط إنتاج مطابق.
Select a matching production line.|اختر خط إنتاج من القائمة.
Add an item to print.|أضف صنفاً للطباعة.
Choose an inventory item from the suggestions.|اختر صنفاً من قائمة الاقتراحات.
Allow pop-ups to print the label sheet.|اسمح بالنوافذ المنبثقة لطباعة ورقة الملصقات.
Handed to purchaser ____________________   Date ______________|سُلّم إلى المشتري ____________________   التاريخ ______________
Loading company data…|جارٍ تحميل بيانات الشركة…
Connection needs attention|تعذّر الاتصال
Retry connection|إعادة محاولة الاتصال
Open the complete viewing link supplied by the owner.|افتح رابط العرض الكامل الذي أرسله مالك النظام.
Read-only access · Add, edit and import are unavailable.|صلاحية عرض فقط · الإضافة والتعديل والاستيراد غير متاحة.
Use your company account on any device.|استخدم حساب الشركة على أي جهاز.
Start the camera or choose a QR image. Images are processed on this device.|شغّل الكاميرا أو اختر صورة رمز QR. تُعالج الصور على هذا الجهاز.
Scanned / handheld scanner item number|رقم الصنف المقروء بالماسح
Choose your administrator email and password. This setup works once.|أدخل بريد مدير النظام وكلمة المرور لإعداد الحساب أول مرة.
Reload saved records and close edit|تحميل السجلات المحفوظة وإغلاق التعديل
Save not confirmed · Reload company data|تعذّر تأكيد الحفظ · أعد تحميل بيانات الشركة
Changes were rejected · Review the message and correct the entry|تم رفض التغييرات · راجع الرسالة وصحح الإدخال
Warehouse Administrator|مسؤول المستودع
Signature:|التوقيع:
Review date|تاريخ المراجعة
First row must contain column headers. Match your file columns below.|يجب أن يحتوي الصف الأول على عناوين الأعمدة. طابق أعمدة الملف أدناه.
Use a worksheet with column headers in its first row. Map your SAP columns below.|اختر ورقة تبدأ بعناوين الأعمدة، ثم طابق أعمدة SAP أدناه.
For NEW items only: use file QTY as reviewed opening physical stock.|للأصناف الجديدة فقط: استخدم كمية الملف رصيداً افتتاحياً بعد المراجعة.
Leave unchecked to start new physical quantities at zero. Existing physical quantities never change.|اترك الخيار فارغاً لبدء الأصناف الجديدة برصيد صفر. تبقى أرصدة الأصناف الحالية كما هي.
Restore full backup (.json, up to 20 MB)|استعادة نسخة احتياطية كاملة (JSON، حتى ٢٠ ميغابايت)
Use the same CRM address and sign in with your company account on each device. An internet connection is required to load and save company records.|استخدم رابط النظام نفسه وسجّل الدخول بحساب الشركة على كل جهاز. يتطلب تحميل السجلات وحفظها اتصالاً بالإنترنت.
In stock|متوفر
SAP posting date (if available)|تاريخ الترحيل في SAP (إن وجد)
SAP Goods Issue document number (if available)|رقم مستند صرف المواد في SAP (إن وجد)
SAP Goods Issue file (.xlsx / .xls / .csv, up to 10 MB)|ملف صرف المواد من SAP (Excel أو CSV، حتى ١٠ ميغابايت)
Select your SAP export to preview matches.|اختر ملف SAP لمعاينة الحركات المطابقة.
Company code|رمز الشركة
Review stock movements, maintain inventory and export reports|مراجعة الحركات وإدارة المخزون وتصدير التقارير
Manage inventory, reports, employees and settings|إدارة المخزون والتقارير والموظفين والإعدادات
Record stock received and issued; view stock levels|تسجيل الوارد والصرف وعرض الأرصدة
Operational access|صلاحيات تشغيلية
A header row and data rows are required.|يجب أن يحتوي الملف على صف للعناوين وصفوف للبيانات.
A save is already in progress. Please wait.|جارٍ حفظ التغييرات. يرجى الانتظار.
Administrator access required.|يتطلب هذا الإجراء صلاحية مسؤول النظام.
Allow pop-ups for this CRM, then select Print / Save PDF again.|اسمح بالنوافذ المنبثقة ثم اختر الطباعة أو حفظ PDF مجدداً.
Allow pop-ups to print this request.|اسمح بالنوافذ المنبثقة لطباعة هذا الطلب.
Camera could not start. Choose a QR image or enter the item number.|تعذّر تشغيل الكاميرا. اختر صورة QR أو أدخل رقم الصنف.
Camera is unavailable in this browser. Choose a QR image or use a handheld scanner.|الكاميرا غير متاحة في هذا المتصفح. اختر صورة QR أو استخدم ماسحاً يدوياً.
Camera permission was denied. Allow camera access or choose a QR image.|تم رفض إذن الكاميرا. اسمح باستخدامها أو اختر صورة QR.
Choose an Excel (.xlsx / .xls) or CSV file.|اختر ملف Excel أو CSV.
Complete entry is locked. Editing and cancellation are not allowed.|الحركة المكتملة مقفلة ولا يمكن تعديلها أو إلغاؤها.
Complete entry is locked.|الحركة المكتملة مقفلة.
Correct the date range first.|صحّح نطاق التاريخ أولاً.
Could not read this image. Try a PNG or JPG QR image.|تعذّرت قراءة الصورة. جرّب صورة QR بصيغة PNG أو JPG.
Department ID does not match the selected department.|رمز القسم لا يطابق القسم المحدد.
Department saved to company database.|تم حفظ القسم في قاعدة بيانات الشركة.
Department, receiver and applicant are required.|القسم واسم المستلم ومقدم الطلب مطلوبة.
Employee account created.|تم إنشاء حساب الموظف.
Enter a cancellation reason.|أدخل سبب الإلغاء.
Enter a description and unit of measure.|أدخل الوصف ووحدة القياس.
Enter a valid SAR unit cost.|أدخل تكلفة وحدة صحيحة بالريال.
Enter a valid quantity.|أدخل كمية صحيحة.
Entry not found.|الحركة غير موجودة.
From date must be before or equal to To date.|يجب أن يسبق تاريخ البداية تاريخ النهاية أو يساويه.
Item not found in inventory.|الصنف غير موجود في المخزون.
Map all required (*) columns to continue.|طابق جميع الأعمدة المطلوبة (*) للمتابعة.
Map each column only once.|طابق كل عمود مرة واحدة فقط.
Map the item number and description columns to continue.|طابق عمودي رقم الصنف والوصف للمتابعة.
Map the five required columns to continue.|طابق الأعمدة الخمسة المطلوبة للمتابعة.
New movements will update physical stock.|ستحدّث الحركات الجديدة الرصيد الفعلي.
No columns found.|لم يُعثر على أعمدة.
No readable QR code found. Try a clearer image.|تعذرت قراءة رمز QR. جرّب صورة أوضح.
No worksheets found.|لا توجد أوراق عمل.
Please correct column mapping.|يرجى تصحيح مطابقة الأعمدة.
Print layout could not load. Close this tab and select Print again.|تعذّر تحميل تنسيق الطباعة. أغلق علامة التبويب واختر الطباعة مجدداً.
Quantity cannot be smaller than the existing SAP posting.|يجب ألا تقل الكمية عن الكمية المرحلة في SAP.
Reload company data before saving another entry.|أعد تحميل بيانات الشركة قبل حفظ حركة أخرى.
Request failed.|تعذّر تنفيذ الطلب.
Select a department description from the company list.|اختر قسماً من قائمة أقسام الشركة.
Select a production line belonging to the selected department.|اختر خط إنتاج تابعاً للقسم المحدد.
Select an item and a positive quantity.|اختر صنفاً وأدخل كمية أكبر من صفر.
Select an item from Inventory.|اختر صنفاً من المخزون.
Sign in failed.|تعذّر تسجيل الدخول.
Sign out failed. Please retry.|تعذّر تسجيل الخروج. حاول مجدداً.
This entry is already cancelled.|هذه الحركة ملغاة بالفعل.
This item changed. Reopen it to see the latest details.|تم تعديل الصنف. أعد فتحه للاطلاع على أحدث البيانات.
This item code already exists.|رمز الصنف مستخدم بالفعل.
Unexpected server response. Please refresh.|استجابة غير متوقعة من الخادم. أعد تحميل الصفحة.
Search item, applicant, department or location…|ابحث بالصنف أو مقدم الطلب أو القسم أو الموقع…
Your name|اسمك
Current filtered records|السجلات المصفاة الحالية
Stock in|وارد المخزون
Stock out|صرف المخزون
Pending approval|بانتظار الاعتماد
Date of issue|تاريخ الصرف
Goods Issue|صرف المواد
Issued Qty|الكمية المصروفة
Stock Out Date|تاريخ الصرف
SAP Posting Date|تاريخ الترحيل في SAP
Item number / Material *|رقم الصنف / المادة *
Item No. *|رقم الصنف *
Document number|رقم المستند
Production lines|خطوط الإنتاج
Department description|اسم القسم
Description *|الوصف *
New item|صنف جديد
Update details|تحديث البيانات
Unchanged|دون تغيير
ROW|الصف
ACTION|الإجراء
PHYSICAL QTY AFTER ROW|الرصيد الفعلي بعد الحركة
In stock|متوفر
No physical stock effect|لا يؤثر في الرصيد الفعلي
Current stock|الرصيد الحالي
Historical|تاريخي
Stock In/Out|الوارد والصرف
History only|تاريخي فقط
Physical stock|الرصيد الفعلي
Locked|مقفل
🔒 Locked|🔒 مقفل
Register|السجل
Low stock|مخزون منخفض
`;
  for(const line of vocabulary.trim().split('\n')){
    const [english,arabic]=line.split('|');ar.set(english.toLowerCase(),arabic);
  }
  const terms=new Map(Object.entries({
    'cups section':'قسم الأكواب','eps section':'قسم EPS','filler section':'قسم الحشوات','foam section':'قسم الفوم','paper section':'قسم الورق','pc board section':'قسم ألواح البولي كربونات','pe-foam section':'قسم فوم البولي إيثيلين','print section':'قسم الطباعة','sand panel section':'قسم الألواح العازلة','xps section':'قسم XPS','work shop':'الورشة','grneral all':'الإدارة العامة','coating':'الطلاء','general':'عام',
    'cup mould indomi':'قالب أكواب إندومي','cup mould 8-oz':'قالب أكواب 8 أونصات','cup mould 6-oz':'قالب أكواب 6 أونصات','cup printing indomi':'طباعة أكواب إندومي','eps expanssion':'تمديد حبيبات EPS','eps block mold':'قالب كتل EPS','eps cutting':'تقطيع EPS','t shape insert mold':'قالب إدخال بشكل T','boiler 3 ton':'غلاية 3 أطنان','boiler 5 ton':'غلاية 5 أطنان','filler mach':'ماكينة الحشوات','foam extruder':'باثق الفوم','irwin mach 1':'ماكينة إروين 1','irwin mach 2':'ماكينة إروين 2','tongshing mach 1':'ماكينة تونغشينغ 1','tongshing mach 2':'ماكينة تونغشينغ 2','rec room foam':'غرفة إعادة تدوير الفوم','paper cups':'أكواب ورقية','poly carbonate mach':'ماكينة البولي كربونات','extruder 185mm':'باثق 185 مم','offline lamination':'تغليف خارج الخط','rec pe-foam':'إعادة تدوير فوم PE','thickness mach':'ماكينة السماكة','air compr / m':'ضاغط هواء / M','flexo 4 color':'طباعة فلكسو 4 ألوان','flexo 6 color':'طباعة فلكسو 6 ألوان','roto 9 color':'طباعة روتو 9 ألوان','slitter tiwan':'ماكينة تقطيع تايوانية','slitter china':'ماكينة تقطيع صينية','lamination line':'خط التغليف','solventless lamination':'تغليف بدون مذيبات','sand panel mach':'ماكينة الألواح العازلة','xps extruderder':'باثق XPS','rec room xps':'غرفة إعادة تدوير XPS','air compr ga90 / h':'ضاغط هواء GA90 / H','air compr ga110 / h':'ضاغط هواء GA110 / H','g pack wshop':'ورشة G Pack','slitter machine':'ماكينة التقطيع',
    'pcs':'قطعة','pc':'قطعة','pack':'عبوة','kg':'كجم','ltr':'لتر','mtr':'متر','box':'صندوق','pair':'زوج','roll':'لفة','set':'طقم',
    'welding rod':'قضيب لحام','bearing':'محمل','heater':'سخان','pressure sensor':'حساس ضغط','hose clamp':'مشبك خرطوم','washer':'وردة','hex nut':'صامولة سداسية','hex bolt':'مسمار سداسي الرأس','allen key':'مفتاح ألن'
  }));
  function term(text){return text.split(' — ').map(part=>terms.get(part.trim().toLowerCase())||ar.get(part.trim().toLowerCase())||part).join(' — ');}
  function translate(raw){
    const text=raw.trim(), bare=text.replace(/\s*\*$/,'');
    if(text.includes('stocked item(s) missing price'))return text.replace('Known stock value:','قيمة المخزون المسعّر:').replace('stocked item(s) missing price','صنف في المخزون بدون سعر').replace('SAR','ر.س');
    if(text.includes(' priced issues'))return text.replace('priced issues','قيمة الصرف المسعّر').replace('issue(s) missing price','حركة صرف بدون سعر').replace('SAR','ر.س');
    const exact=ar.get(bare.toLowerCase());
    if(exact)return raw.replace(text,exact+(bare!==text?' *':''));
    const count=text.match(/^(\d+) (matching records|records)$/i);
    if(count)return count[1]+' سجل';
    const edit=text.match(/^Edit (Stock In|Stock Out)$/);
    if(edit)return 'تعديل '+ar.get(edit[1].toLowerCase());
    const page=text.match(/^Page (\d+) of (\d+)$/);if(page)return 'صفحة '+page[1]+' من '+page[2];
    if(text.includes(' · Sync pending'))return text.replace(' · Sync pending',' · بانتظار المزامنة');
    if(text.includes(' · Needs review · '))return text.replace(' · Needs review · ',' · يحتاج إلى مراجعة · ');
    const patterns=[
      [/^Synced · (\d+)$/,'تمت المزامنة · $1'],
      [/^Device entries \((\d+)\)$/,'حركات الجهاز ($1)'],
      [/^(\d+) movement records · (\d+) cancelled\..*$/,'عدد الحركات: $1 · الملغاة: $2. إجماليات الرصيد الفعلي تستثني الحركات التاريخية والملغاة، وإجمالي الاستلام يستثني الرصيد الافتتاحي.'],
      [/^(\d+) posting rows · Printed: (.*)$/,'عدد صفوف الترحيل: $1 · تاريخ الطباعة: $2'],
      [/^Last refreshed: (.*)$/,'آخر تحديث: $1'],
      [/^SAR ([0-9.,]+)$/,'$1 ر.س'],
      [/^(\d+) of (\d+) records$/, '$1 من $2 سجل'],
      [/^Insufficient stock. Available: (.*)$/,'الرصيد غير كافٍ. المتاح: $1'],
      [/^Loading (.*)…$/,'جارٍ تحميل $1…'],
      [/^SAR per (.*)$/,'ريال لكل $1'],
      [/^Document number: (.*)$/,'رقم المستند: $1']
    ];
    for(const [pattern,to] of patterns)if(pattern.test(text))return text.replace(pattern,to);
    const prefixes={'Requested by ':'مقدم الطلب: ','Reviewed by ':'راجعه: ','Known stock value: ':'قيمة المخزون المسعّر: ','Stock value: ':'قيمة المخزون: ','Last receipt: ':'آخر استلام: ','Edit purchase request · ':'تعديل طلب الشراء · '};
    for(const [prefix,arabic] of Object.entries(prefixes))if(text.startsWith(prefix))return arabic+text.slice(prefix.length);
    return raw;
  }
  let lang='en';
  try{if(localStorage.getItem(key)==='ar')lang='ar';}catch{}
  const originals=new WeakMap();
  function change(holder,field,current,write,translator=translate){
    const saved=originals.get(holder)||{};
    const old=saved[field];
    const source=old && current===old.output?old.source:current;
    const output=lang==='ar'?translator(source):source;
    if(output!==current){saved[field]={source,output};originals.set(holder,saved);write(output);}
  }
  function update(root){
    if(root.nodeType===3){
      const el=root.parentElement;
      if(!el || el.closest('#workshop,#workshop-dialog,script,style,textarea,datalist,[data-language],svg,[contenteditable],.itemrecord-link,[data-line-results]'))return;
      if(el.closest('[data-item-description],td[data-field="description"],.label-selection small,.pr-card strong,.card h3'))return;
      const businessTerm=el.closest('[data-term],td[data-field=uom],td[data-label="Dept Desc"],td[data-label="Prod Line"],td[data-label="Status"],option');
      const cell=el.closest('td');
      const cellLabel=cell && (originals.get(cell)?.['data-label']?.source || cell.dataset.label);
      if(businessTerm || ['Dept Desc','Prod Line','Status','Unit','UoM','SAP Status','Production line'].includes(cellLabel)){
        if(el.tagName==='OPTION' && !el.hasAttribute('value'))el.value=el.textContent;
        if(el.closest('#applicantfilter'))return;
        change(root,'text',root.data,v=>{root.data=v},term);return;
      }
      // Data cells and user-supplied descriptions must remain literal.
      if(el.closest('td')&&!el.closest('button,small,.pill') || el.closest('.pr-card strong,.label-selection strong,.label-selection small,.card h3,.applicant-card h3,#itemrecordlocation strong,#itemrecordtitle,#item-details-code'))return;

      change(root,'text',root.data,v=>{root.data=v});return;
    }
    if(root.nodeType!==1 || root.matches('script,style,template,svg,datalist'))return;
    if(root.hasAttribute('data-language')){
      const label=lang==='ar'?'English':'العربية';
      if(root.textContent!==label)root.textContent=label;
      root.lang=lang==='ar'?'en':'ar';return;
    }
    for(const a of ['placeholder','title','aria-label','data-label'])if(root.hasAttribute(a))change(root,a,root.getAttribute(a),v=>root.setAttribute(a,v));
    for(const child of root.childNodes)update(child);
  }
  function apply(doc){
    doc.documentElement.lang=lang;doc.documentElement.dir=lang==='ar'?'rtl':'ltr';
    if(doc.body)update(doc.body);
  }
  window.applyCrmLanguage=apply;
  apply(document);
  document.addEventListener('click',event=>{
    if(!event.target.closest('[data-language]'))return;
    lang=lang==='ar'?'en':'ar';try{localStorage.setItem(key,lang)}catch{}apply(document);
  });
  new MutationObserver(records=>{
    if(lang!=='ar')return;
    for(const r of records){
      if(r.type==='childList')for(const node of r.addedNodes)update(node);
      else update(r.target);
    }
  }).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['placeholder','title','aria-label','data-label']});
})();
