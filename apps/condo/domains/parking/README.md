# Parking domain (зогсоол)

`Vehicle` бол оршин суугчийн машин: байр (`property`), тоот (`unitName` + `unitType`), эзэн (`contact`, заавал биш),
улсын дугаар (`plateNumber`), хүчинтэй хугацаа (`validUntil`, заавал биш).

Дүрэм:
- Нэг тоотод идэвхтэй (устгаагүй) машин **2**-оос ихгүй (`MAX_VEHICLES_PER_UNIT`). Энэ хязгаар дотор оршин суугч үнэгүй зогсоно.
- Нэг байгууллагад нэг дугаар давхардахгүй.
- Дугаарыг хэвийн болгоно: том үсэг, зай/зураасгүй, латин ижил хэлбэртэй үсгийг кирилл болгоно (`1234 yba` → `1234УВА`).
  Hutuch Parking яг ижил аргаар хэвийн болгодог.
- Оршин суугчийн `Contact` устахад (нүүж гарсан) холбоотой машинууд нь хамт устана.
- Ажилтан `canReadContacts` / `canManageContacts` эрхээр машиныг харж, засна.
- Mini-app (B2BApp)-ын service user `canReadVehicles` / `canManageVehicles` эрхтэй.

## Hutuch Parking-тэй холбох

Машин нэмэгдэх, засагдах, устах бүрд `@open-condo/webhooks` өөрчлөгдсөн бичлэгүүдийг Hutuch Cloud руу илгээнэ.
Hutuch холбосон зогсоолд тэдгээрийг "үнэгүй" эрхээр нэмж, устсан машиныг хасна.

1. Hutuch Cloud-ын самбарт **СӨХ** цонхонд "Холболтын хаяг үүсгэх" дарж хаягийг хуулна:
   `https://<нэр>.hutuch.mn/api/integrations/soh/v1/vehicles/<нууц токен>`.
2. Admin UI-д (`/admin`):
   - `B2BApp` "Hutuch Parking" үүсгэнэ, `B2BAppAccessRightSet`-д `canReadVehicles`, `canReadProperties`,
     `canReadContacts`, `canReadOrganizations` эрхийг өгнө.
   - Service user үүсгээд (`registerNewServiceUser`) `B2BAppAccessRight`-аар энэ апп, эрхийн багцтай холбоно.
   - Байгууллага бүр аппыг холбоно (`B2BAppContext`, status `Finished`). Service user зөвхөн холбосон байгууллагын машиныг харна.
   - `Webhook`: user = дээрх service user, url = 1-р алхмын хаяг.
   - `WebhookSubscription`: model = `Vehicle`, fields = `HUTUCH_WEBHOOK_FIELDS` (`constants.js`):
     `{ id unitName unitType plateNumber brand validUntil deletedAt updatedAt property { id address } contact { name phone } }`.
     Хуучин машинуудыг бүгдийг илгээхийн тулд `syncedAt`-ийг эрт огноогоор тавина.
3. Worker (`yarn workspace @app/condo worker`) ажиллаж байх ёстой: webhook-ийг тэр илгээдэг.

Hutuch 2xx биш хариу өгвөл `syncedAt` урагшлахгүй тул дараагийн удаа ижил бичлэгүүд дахин илгээгдэнэ, өгөгдөл алдагдахгүй.
B2BApp service user ердийн хүсэлтэд устсан машиныг харахгүй, харин webhook устсан машиныг тодорхой асууж авдаг тул нүүж гарсан айлын эрх Hutuch дээр хаагдана.
