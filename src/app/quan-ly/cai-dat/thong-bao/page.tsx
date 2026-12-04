import { redirect } from "next/navigation";

// Mục này chỉ Admin NexusZone sửa (phần mềm NexusZone Admin) nên không hiện trên web nữa (chủ sản phẩm, 04/12).
export default function Page() {
  redirect("/quan-ly/cai-dat/quy-dinh");
}
