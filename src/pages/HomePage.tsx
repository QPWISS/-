import { Card, Tag } from '@/components/ui';

export function HomePage() {
  return (
    <>
      <Card>
        <h2>أهلاً بك في اتصل نصل 👋</h2>
        <p className="muted">النسخة الجديدة قيد البناء. هذه صفحة الأساس (المرحلة 1).</p>
        <Tag tone="warn">قيد التطوير</Tag>
      </Card>
      <Card>
        <h3>ما الذي ينتظرنا؟</h3>
        <ol className="list">
          <li>الحسابات والأدوار</li>
          <li>الأقسام والمتاجر والسلة</li>
          <li>الطلب والدفع والتتبع</li>
          <li>الإدارة ومدير المتجر والسائق</li>
          <li>الإشعارات والتثبيت كتطبيق</li>
        </ol>
      </Card>
    </>
  );
}
