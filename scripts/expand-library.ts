import { EXTRA_PACKS } from "../database/learning-packs";
import { packRows } from "../database/pack-rows";
import { closeDatabase, repo, withTransaction } from "../src/lib/repositories";

async function expand() {
  let added = 0;
  await withTransaction(async () => {
    for (const { groups, ...meta } of EXTRA_PACKS) {
      const exists = await repo.learningActivity.findFirst({ where: { titleEn: meta.titleEn, source: "PRESET" } });
      if (exists) continue;
      const activity = await repo.learningActivity.create({ data: { ...meta, source: "PRESET", revision: 1 } });
      for (const item of packRows({ ...meta, groups })) {
        await repo.activityItem.create({ data: { activityId: activity.id, ...item } });
      }
      added++;
    }
  });
  console.log("Added preset activities:", added);
}
expand().catch(e => { console.error(e.code ?? e.name); process.exitCode = 1; }).finally(closeDatabase);
