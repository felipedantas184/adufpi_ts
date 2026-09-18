import AdminDiagnostico from "@/components/AdminDiagnostico";
import { useAuth } from "@/context/AuthContext";
import Layout from "@/layout/Layout";
import Head from "next/head";
import { useRouter } from "next/router";
import { useEffect } from "react";

const AdminDiagnosticoPage = () => {
  const router = useRouter();
  const { userData, loadingUser } = useAuth();

  // Guard: só admin. Não passa pelo SSR (dados do usuário vêm do contexto).
  useEffect(() => {
    if (!loadingUser && userData && !userData.admin) {
      router.push("/");
    }
  }, [loadingUser, userData, router]);

  if (loadingUser || !userData?.admin) return null;

  return (
    <>
      <Head>
        <title>Diagnóstico do Banco | ADUFPI</title>
        <meta name="robots" content="noindex,nofollow" />
        <meta name="viewport" content="width=device-width,initial-scale=1.0" />
      </Head>
      <Layout>
        <AdminDiagnostico />
      </Layout>
    </>
  );
};

export default AdminDiagnosticoPage;