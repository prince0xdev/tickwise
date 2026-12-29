import { PublicProfileScreen } from '@/components/screens/public-profile';

type Props = { params: Promise<{ username: string }> };
const read = async (params: Props['params']) => decodeURIComponent((await params).username);
export async function generateMetadata({ params }: Props) { return { title: await read(params) }; }
export default async function Page({ params }: Props) { return <PublicProfileScreen username={await read(params)} />; }
