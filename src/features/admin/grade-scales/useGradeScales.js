import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { gradeScalesApi } from "@/services/api/admin/gradeScales";

export const gradeScalesKeys = {
  all: ["admin", "grade-scales"],
  summary: () => [...gradeScalesKeys.all, "summary"],
  list: (params) => [...gradeScalesKeys.all, "list", params],
  detail: (id) => [...gradeScalesKeys.all, "detail", Number(id)],
};

export function useGradeScalesSummary() {
  return useQuery({ queryKey: gradeScalesKeys.summary(), queryFn: gradeScalesApi.summary });
}

/** Every scale with its entries (one per bylaw, so a single page is enough). */
export function useGradeScalesList(params) {
  return useQuery({
    queryKey: gradeScalesKeys.list(params),
    queryFn: () => gradeScalesApi.list(params),
  });
}

/** Letter counts and pass grades also show on the bylaw cards. */
function useInvalidateGradeScales() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: gradeScalesKeys.all }),
      queryClient.invalidateQueries({ queryKey: ["admin", "bylaws"] }),
    ]);
}

/** The verified switch flips at once and rolls back if the server refuses. */
export function useUpdateGradeScale() {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateGradeScales();
  return useMutation({
    mutationFn: ({ id, ...changes }) => gradeScalesApi.update(id, changes),
    onMutate: async ({ id, ...changes }) => {
      await queryClient.cancelQueries({ queryKey: gradeScalesKeys.all });
      const previous = queryClient.getQueriesData({ queryKey: gradeScalesKeys.all });
      queryClient.setQueriesData({ queryKey: [...gradeScalesKeys.all, "list"] }, (data) =>
        data?.items
          ? {
              ...data,
              items: data.items.map((item) => (item.id === id ? { ...item, ...changes } : item)),
            }
          : data,
      );
      return { previous };
    },
    onError: (_error, _vars, context) =>
      context?.previous.forEach(([key, data]) => queryClient.setQueryData(key, data)),
    onSettled: invalidate,
  });
}

export function useReplaceGradeScaleEntries() {
  const invalidate = useInvalidateGradeScales();
  return useMutation({
    mutationFn: ({ id, entries, verifiedAgainstPdf }) =>
      gradeScalesApi.replaceEntries(id, entries, { verifiedAgainstPdf }),
    onSuccess: invalidate,
  });
}
