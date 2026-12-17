import { MigrateUpArgs, sql } from '@payloadcms/db-d1-sqlite'

/** Content only: the link to the PA system video, unless the board has already added one. */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(
    sql`UPDATE \`rentals\` SET \`pa_video_url\` = 'https://www.youtube.com/watch?v=R4jIDD-Dzio' WHERE coalesce(\`pa_video_url\`, '') = '';`,
  )
}

export async function down(): Promise<void> {}
