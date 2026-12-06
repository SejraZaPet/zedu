import {useCallback,useEffect,useState} from "react";
import {supabase} from "@/integrations/supabase/client";
import {useAuth} from "@/contexts/AuthContext";
import {StudentDashboardTile} from "./StudentDashboardTile";
import {Button} from "@/components/ui/button";
import {NotebookPen} from "lucide-react";
export default function StudentPracticeDiaryTile(){
 const {user,role}=useAuth();const userId=user?.id;const [active,setActive]=useState(false);const [error,setError]=useState(false);const [loading,setLoading]=useState(true);
 const load=useCallback(async()=>{setLoading(true);setError(false);const r=await supabase.rpc("my_practice_diary_classes");setActive(!r.error&&!!r.data?.length);setError(!!r.error);setLoading(false);},[]);
 useEffect(()=>{setActive(false);if(!userId||role!=="user"){setLoading(false);return;}void load();const timer=window.setInterval(()=>void load(),60000);return()=>window.clearInterval(timer);},[userId,role,load]);
 if(role!=="user")return null;
 if(error)return <p role="alert" className="text-sm text-destructive">Praxi se nepodařilo ověřit. <Button variant="link" onClick={()=>void load()}>Zkusit znovu</Button></p>;
 if(loading)return <p role="status" className="text-sm text-muted-foreground">Ověřuji praxi…</p>;
 return active?<StudentDashboardTile id="practice-diary" icon={NotebookPen} title="Deník praxe" description="Moje odborná praxe" to="/student/digitalni-denik" tone="notebook"/>:null;
}
