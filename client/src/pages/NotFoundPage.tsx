import { Link } from 'react-router-dom';
import { Button, EmptyState } from '../components/ui';
import { useTranslation } from '../hooks/useLanguage';

export function NotFoundPage() {
  const t = useTranslation();

  return (
    <div className="py-10">
      <EmptyState
        title={t.common.noDataYet}
        description="The page you requested does not exist in RythuVani AI."
        action={
          <Link to="/dashboard">
            <Button variant="primary">{t.nav.backToDashboard}</Button>
          </Link>
        }
      />
    </div>
  );
}
