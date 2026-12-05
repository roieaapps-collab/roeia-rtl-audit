// مثال JSX + Tailwind: كلاسات فيزيائية وكائن ستايل فيزيائي
export function PriceCard() {
  return (
    <div className="ml-4 mr-2 text-left border-l-2 rounded-tl-lg" style={{ marginLeft: 12, paddingRight: 8 }}>
      <span className="hover:pl-3 -mr-1">السعر</span>
      <p>للطلب اتصل +966 50 123 4567 الآن</p>
    </div>
  );
}
