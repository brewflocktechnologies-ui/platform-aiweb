import { Badge, Card, PageHeader } from '@brewflocktechnologies-ui/react-components';

const catalogue = [
  {
    name: 'Web Chat',
    tag: 'Widget · Live',
    text: 'Embeddable website support & sales chat widget with custom branding, launcher, and domain allowlists.',
  },
  {
    name: 'Email',
    tag: 'SMTP / OAuth',
    text: 'Inbound and outbound support mailboxes (e.g., support@, billing@) with automated threading.',
  },
  {
    name: 'WhatsApp',
    tag: 'Business API',
    text: 'Official WhatsApp Business numbers, verified display names, and template messaging.',
  },
  {
    name: 'Instagram',
    tag: 'Direct Messages',
    text: 'Instagram Business account integration for handling customer DMs and story replies.',
  },
];

/** The platform's channel types: the template's four cards. */
export function ChannelsCataloguePage() {
  return (
    <div className="flex flex-col gap-l">
      <PageHeader title="Channels" />
      <div className="grid grid-cols-1 gap-l md:grid-cols-2">
        {catalogue.map((c) => (
          <Card key={c.name} title={c.name} headingLevel={2} actions={<Badge>{c.tag}</Badge>}>
            <p className="text-foreground-2">{c.text}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
