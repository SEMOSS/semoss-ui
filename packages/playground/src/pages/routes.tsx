import { Navigate, type RouteObject } from "react-router";
import { AuthenticatedLayout } from "./authenticated-layout";
import { EditWorkspacePage } from "./edit-workspace-page";
import { EmbedPage } from "./embed-page";
import { ErrorPage } from "./error-page";
import { KnowledgeDetailPage } from "./knowledge-detail-page";
import { DocumentLibrary } from "./knowledge-page";
import { LoginPage } from "./login-page";
import { MainLayout } from "./main-layout";
import { NewRoomPage } from "./new-room-page";
import { NewWorkspacePage } from "./new-workspace-page";
import { RoomPage } from "./room-page";
import { RootLayout } from "./root-layout";
import { WorkspaceDetailPage } from "./workspace-detail-page";
import { WorkspacePage } from "./workspace-page";

export const routes: RouteObject[] = [
	{
		// wrap eveything in an error boundary to catch any errors in the layouts or login page
		element: <RootLayout />,
		errorElement: <ErrorPage />,
		children: [
			{
				element: <AuthenticatedLayout />,
				children: [
					{
						element: <MainLayout />,
						children: [
							{
								// all the main app routes
								// wrap in an error boundary to catch any errors in the room or workspace pages
								errorElement: <ErrorPage isInnerComponent />,
								children: [
									{
										path: "new",
										element: <NewRoomPage />,
									},
									{
										path: "room/:roomId",
										element: <RoomPage />,
									},
									{
										path: "embed/*",
										element: <EmbedPage />,
									},
									{
										path: "agent",
										element: <WorkspacePage />,
									},

									{
										path: "agent/new",
										element: <NewWorkspacePage />,
									},
									{
										path: "agent/:workspaceId",
										element: <WorkspaceDetailPage />,
									},
									{
										path: "agent/:workspaceId/edit",
										element: <EditWorkspacePage />,
									},
									{
										path: "knowledge",
										element: <DocumentLibrary />,
									},
									{
										path: "knowledge/:knowledgeId",
										element: <KnowledgeDetailPage />,
									},
									{
										path: "*",
										element: <Navigate to="/new" replace />,
									},
								],
							},
						],
					},
				],
			},
			{
				path: "/login",
				element: <LoginPage />,
			},
			{
				path: "*",
				element: <Navigate to="/login" replace />,
			},
		],
	},
];
