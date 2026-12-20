import { EagerLink } from "@/components/eager-link.tsx";
import { NewGroupForm } from "@/components/new-group-form.tsx";
import { Thumb } from "@/components/thumb.tsx";
import { listGroups } from "@/lib/groups.ts";
import { siteOrigin } from "@/lib/origin.ts";
import { requireUser } from "@/lib/session.ts";

export default async function Dashboard() {
  const user = await requireUser();
  const groups = await listGroups(user.id);
  return (
    <div className="dashboard">
      <section>
        <h1>Seus grupos</h1>
        {groups.length === 0 ? (
          <p className="empty">Você ainda não tem grupos. Crie o primeiro e depois envie as imagens.</p>
        ) : (
          <ul className="groups">
            {groups.map((group) => (
              <li key={group.id}>
                <EagerLink href={`/painel/${group.slug}`}>
                  {group.coverId ? <Thumb id={group.coverId} alt="" animated={group.coverAnimated ?? false} /> : <span className="blank" />}
                  <span className="group-text">
                    <strong>{group.name}</strong>
                    <code>/{user.username}/{group.slug}</code>
                    <span className="muted">
                      {group.imageCount === 1 ? "1 imagem" : `${group.imageCount} imagens`},{" "}
                      {group.mode === "random" ? "aleatório" : "sequencial"}
                    </span>
                  </span>
                </EagerLink>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <h2>Novo grupo</h2>
        <NewGroupForm prefix={`${await siteOrigin()}/${user.username}/`} />
      </section>
    </div>
  );
}
