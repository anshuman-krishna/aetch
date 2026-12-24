import { ButtonLink } from '@/ui/button';
import { Page } from '@/ui/page';

export default function NotFound() {
  return (
    <Page narrow title="Nothing here" note="Either it was taken down, or the link is wrong.">
      <div className="p-4 sm:p-6">
        <ButtonLink href="/">Back to the front</ButtonLink>
      </div>
    </Page>
  );
}
