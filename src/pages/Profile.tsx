import { ArrowLeft, Mail, ShieldCheck, User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useWorkspaceCenter } from '@/contexts/WorkspaceCenterContext';

export default function Profile() {
  const { userIdentity, mode, settings } = useWorkspaceCenter();
  const navigate = useNavigate();

  const initials = userIdentity.name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(-1)}
            className="text-muted-foreground hover:text-foreground"
            aria-label="Go back"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              Operator Authority Profile
            </h1>
            <p className="text-xs text-muted-foreground">
              Host-provided identity used for human-in-the-loop approval signatures
            </p>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="border-border bg-card">
            <CardContent className="pt-6 flex flex-col items-center text-center">
              <Avatar className="h-16 w-16 mb-3 rounded-sm">
                <AvatarFallback className="text-lg bg-primary/15 text-primary rounded-sm font-mono">
                  {initials || 'WO'}
                </AvatarFallback>
              </Avatar>
              <h2 className="text-base font-semibold text-foreground">{userIdentity.name}</h2>
              <p className="text-xs text-muted-foreground mb-3">{userIdentity.email}</p>
              <Badge variant="outline" className="capitalize rounded-sm border-primary/40 text-primary bg-primary/10">
                <ShieldCheck className="h-3 w-3 mr-1" /> {userIdentity.role} Authority
              </Badge>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2 border-border bg-card">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <User className="h-4 w-4 text-primary" />
                Slate Host Identity &amp; Authority Scope
              </CardTitle>
              <CardDescription className="text-xs">
                Provided by the Slate Workspace host container via WorkspaceApprovalCenter props
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <Label className="text-[11px]">Display Name</Label>
                <Input value={userIdentity.name} disabled className="h-8 text-xs mt-1 bg-muted" />
              </div>
              <div>
                <Label className="text-[11px]">Email</Label>
                <div className="flex items-center h-8 px-3 mt-1 rounded-sm border border-border bg-muted text-muted-foreground gap-2">
                  <Mail className="h-3.5 w-3.5" />
                  <span>{userIdentity.email}</span>
                </div>
              </div>
              <div>
                <Label className="text-[11px]">Active Runtime Mode</Label>
                <Input value={mode.toUpperCase()} disabled className="h-8 text-xs font-mono mt-1 bg-muted" />
              </div>
              <div>
                <Label className="text-[11px]">Global Cost Ceiling</Label>
                <Input
                  value={`$${settings.globalCostLimitUsd.toFixed(2)} USD`}
                  disabled
                  className="h-8 text-xs font-mono mt-1 bg-muted"
                />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}
