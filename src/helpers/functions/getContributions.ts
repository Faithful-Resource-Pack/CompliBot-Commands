import { Client } from "@client";
import type { Contribution, Texture } from "@interfaces/database";
import formatPack from "@utility/formatPack";
import axios from "axios";
import { User } from "discord.js";

export interface ContributionResult {
	results: (Contribution & Texture)[];
	counts: Record<string, number>;
	file: Buffer;
}

// schema for sorting textures
const PACK_ORDER = [
	"faithful_32x",
	"faithful_64x",
	"classic_faithful_32x",
	"classic_faithful_64x",
	"classic_faithful_32x_jappa",
	"classic_faithful_64x_jappa",
];

const sortMethods: Record<
	string,
	(a: Contribution & Texture, b: Contribution & Texture) => number
> = {
	dateDesc: (a, b) => b.date - a.date,
	dateAsc: (a, b) => a.date - b.date,
	idDesc: (a, b) => Number(b.id) - Number(a.id),
	idAsc: (a, b) => Number(a.id) - Number(b.id),
	pack: (a, b) => PACK_ORDER.indexOf(a.pack) - PACK_ORDER.indexOf(b.pack),
};

/**
 * Get contributions for a given user and pack
 * @author Evorp
 * @param client Client to search with
 * @param user User to get contributions for
 * @param pack Filter by pack (default all)
 * @returns Contribution data and Text file
 */
export default async function getContributions(
	client: Client,
	user: User,
	pack: string | null,
	current: boolean,
	sort: string,
): Promise<ContributionResult> {
	const [contributions, textures] = await Promise.all([
		axios
			.get<Contribution[]>(
				`${client.tokens.apiUrl}users/${user.id}/contributions${current ? "/current" : ""}`,
			)
			.then((res) => res.data),
		axios
			.get<Record<string, Texture>>(`${client.tokens.apiUrl}textures/raw`)
			.then((res) => res.data),
	]);

	// merge the two objects by id (faster than fetching individually)
	const results: (Contribution & Texture)[] = contributions.map((contribution) => ({
		...contribution,
		...textures[contribution.texture],
	}));

	const counts: Record<string, number> = {};
	const file = Buffer.from(
		results
			.sort(sortMethods[sort])
			.map((data) => {
				const packName = formatPack(data.pack).name;
				counts[packName] ||= 0;
				++counts[packName];
				return pack
					? `[#${data.texture}] ${data.name}`
					: `${packName}: [#${data.texture}] ${data.name}`;
			})
			.join("\n"),
	);

	return {
		results,
		file,
		counts,
	};
}
